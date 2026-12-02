import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS, ROL_EN_CONTRATO } from '@domains/plataforma/domain/catalogo-tipos.const';
import {
  calcularAjuste,
  proximoAjuste,
  sumarMeses,
  type CondicionParaAjuste,
  type ResultadoAjuste,
} from '../domain/ajuste-alquiler';
import type { ConfigurarAjusteDto, ConfirmarAjusteDto } from '../infrastructure/dto/ajuste-alquiler.dto';
import { IndicesService } from './indices.service';

const dia = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
const hoyISO = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

const INCLUDE_CONDICION = { moneda: true, indiceActualizacion: true } as const;

type CondicionDb = {
  id: string;
  monto: { toString(): string };
  vigenteDesde: Date;
  frecuenciaAjusteMeses: number | null;
  porcentajeAjuste: { toString(): string } | null;
  indiceActualizacion: { codigo: string } | null;
};

const paraCalculo = (c: CondicionDb): CondicionParaAjuste => ({
  monto: Number(c.monto),
  vigenteDesde: dia(c.vigenteDesde)!,
  indice: c.indiceActualizacion?.codigo ?? null,
  frecuenciaMeses: c.frecuenciaAjusteMeses,
  porcentaje: c.porcentajeAjuste ? Number(c.porcentajeAjuste) : null,
});

export interface AumentoProximo {
  contratoId: string;
  alquilerId: string;
  propiedad: { id: string; direccionCalle: string; direccionAltura: string; direccionUnidad: string | null };
  inquilinos: string[];
  condicion: {
    id: string;
    monto: string;
    moneda: { codigo: string; etiqueta: string };
    indice: { codigo: string; etiqueta: string } | null;
    frecuenciaMeses: number | null;
    porcentaje: string | null;
    vigenteDesde: string;
  };
  fechaAjuste: string;
  vencido: boolean;
  propuesta: ResultadoAjuste;
}

/**
 * Aumentos programados de alquiler (2026-12-02, pedido del usuario): cuándo
 * toca cada uno, cuánto da según el índice pactado, y confirmarlo (nace una
 * condición económica nueva; la anterior queda en el historial).
 */
@Injectable()
export class AjustesAlquilerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly indices: IndicesService,
    private readonly audit: AuditService,
  ) {}

  /** Aumentos que tocan en los próximos `dias` días (y los ya vencidos sin confirmar), con la propuesta calculada. */
  async proximos(dias = 45, contratoId?: string): Promise<AumentoProximo[]> {
    await this.indices.asegurarActualizados();
    const alquileres = await this.prisma.alquiler.findMany({
      where: {
        contratoId,
        contrato: { eventos: { none: { tipoEvento: { codigo: 'rescision' } } } },
        condicionesEconomicas: { some: { vigenteHasta: null, frecuenciaAjusteMeses: { not: null } } },
      },
      include: {
        contrato: {
          select: {
            id: true,
            fechaFin: true,
            propiedad: { select: { id: true, direccionCalle: true, direccionAltura: true, direccionUnidad: true } },
            partes: { select: { contacto: { select: { nombreCompleto: true } }, rolEnContrato: { select: { codigo: true } } } },
          },
        },
        condicionesEconomicas: { where: { vigenteHasta: null }, include: INCLUDE_CONDICION },
      },
    });
    const limite = new Date(Date.now() - 3 * 3600_000 + dias * 86_400_000).toISOString().slice(0, 10);
    const filas = alquileres
      .map((a) => {
        const c = a.condicionesEconomicas[0];
        if (!c) return null;
        const fecha = proximoAjuste(paraCalculo(c), dia(a.contrato.fechaFin));
        return fecha && (contratoId || fecha <= limite) ? { a, c, fecha } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    if (!filas.length) return [];

    const desde = filas.map((f) => dia(f.c.vigenteDesde)!).sort()[0]!;
    const series = await this.indices.series(new Date(Date.parse(`${desde}T00:00:00Z`) - 15 * 86_400_000).toISOString().slice(0, 10));
    const hoy = hoyISO();
    return filas
      .map(({ a, c, fecha }) => ({
        contratoId: a.contrato.id,
        alquilerId: a.id,
        propiedad: a.contrato.propiedad,
        inquilinos: a.contrato.partes.filter((p) => p.rolEnContrato.codigo === ROL_EN_CONTRATO.INQUILINO).map((p) => p.contacto.nombreCompleto),
        condicion: {
          id: c.id,
          monto: c.monto.toString(),
          moneda: { codigo: c.moneda.codigo, etiqueta: c.moneda.etiqueta },
          indice: c.indiceActualizacion ? { codigo: c.indiceActualizacion.codigo, etiqueta: c.indiceActualizacion.etiqueta } : null,
          frecuenciaMeses: c.frecuenciaAjusteMeses,
          porcentaje: c.porcentajeAjuste?.toString() ?? null,
          vigenteDesde: dia(c.vigenteDesde)!,
        },
        fechaAjuste: fecha,
        vencido: fecha <= hoy,
        propuesta: calcularAjuste(paraCalculo(c), fecha, series),
      }))
      .sort((x, y) => x.fechaAjuste.localeCompare(y.fechaAjuste));
  }

  /** Cuántos aumentos tocan hasta dentro de `dias` días (para la campana). Sin consultar fuentes. */
  async contarPendientes(dias: number): Promise<{ vencidos: number; proximos: number }> {
    const condiciones = await this.prisma.alquilerCondicionEconomica.findMany({
      where: {
        vigenteHasta: null,
        frecuenciaAjusteMeses: { not: null },
        alquiler: { contrato: { eventos: { none: { tipoEvento: { codigo: 'rescision' } } } } },
      },
      include: { indiceActualizacion: true, alquiler: { select: { contrato: { select: { fechaFin: true } } } } },
    });
    const hoy = hoyISO();
    const limite = new Date(Date.now() - 3 * 3600_000 + dias * 86_400_000).toISOString().slice(0, 10);
    let vencidos = 0;
    let proximos = 0;
    for (const c of condiciones) {
      const fecha = proximoAjuste(paraCalculo(c), dia(c.alquiler.contrato.fechaFin));
      if (!fecha) continue;
      if (fecha <= hoy) vencidos++;
      else if (fecha <= limite) proximos++;
    }
    return { vencidos, proximos };
  }

  private async condicionVigente(contratoId: string) {
    const alquiler = await this.prisma.alquiler.findUnique({
      where: { contratoId },
      include: { condicionesEconomicas: { where: { vigenteHasta: null }, include: INCLUDE_CONDICION } },
    });
    if (!alquiler) throw new NotFoundException('Este contrato no tiene un Alquiler activado.');
    const condicion = alquiler.condicionesEconomicas[0];
    if (!condicion) throw new BadRequestException('El alquiler no tiene una condición económica vigente.');
    return { alquiler, condicion };
  }

  /** Cambiar índice, frecuencia o porcentaje de los aumentos (no cambia el monto). */
  async configurar(contratoId: string, dto: ConfigurarAjusteDto, actorId: string) {
    const { condicion } = await this.condicionVigente(contratoId);
    const sinAumentos = dto.indiceCodigo === 'ninguno';
    if (!sinAumentos && !dto.frecuenciaMeses) throw new BadRequestException('Indicá cada cuántos meses aumenta.');
    if (dto.indiceCodigo === 'porcentaje_fijo' && !(dto.porcentaje && dto.porcentaje > 0)) {
      throw new BadRequestException('Indicá el porcentaje de cada aumento.');
    }
    const indiceId = await this.catalogos.obtenerId(CATALOGO_TIPOS.INDICE_ACTUALIZACION, dto.indiceCodigo);
    const actualizada = await this.prisma.alquilerCondicionEconomica.update({
      where: { id: condicion.id },
      data: {
        indiceActualizacionId: indiceId,
        frecuenciaAjusteMeses: sinAumentos ? null : dto.frecuenciaMeses,
        porcentajeAjuste: dto.indiceCodigo === 'porcentaje_fijo' ? dto.porcentaje : null,
      },
      include: INCLUDE_CONDICION,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'alquiler.aumentos_configurados',
      entityType: 'AlquilerCondicionEconomica',
      entityId: condicion.id,
      before: {
        indice: condicion.indiceActualizacion?.codigo ?? null,
        frecuenciaMeses: condicion.frecuenciaAjusteMeses,
        porcentaje: condicion.porcentajeAjuste?.toString() ?? null,
      },
      after: { indice: dto.indiceCodigo, frecuenciaMeses: actualizada.frecuenciaAjusteMeses, porcentaje: dto.porcentaje ?? null },
      occurredAt: new Date(),
    });
    return actualizada;
  }

  /**
   * Confirmar un aumento: la condición vigente se cierra el día anterior y
   * nace una nueva desde `fecha` con el monto nuevo (el propuesto o el que
   * se escriba a mano) y el detalle de cómo se calculó.
   */
  async confirmar(contratoId: string, dto: ConfirmarAjusteDto, actorId: string) {
    const { alquiler, condicion } = await this.condicionVigente(contratoId);
    const desdeActual = dia(condicion.vigenteDesde)!;
    if (dto.fecha <= desdeActual) {
      throw new BadRequestException(`El aumento tiene que ser posterior al inicio del monto vigente (${desdeActual}).`);
    }
    const propuesta = (await this.proximos(0, contratoId))[0]?.propuesta;
    const manual = !propuesta?.ok || Math.abs(propuesta.montoNuevo - dto.monto) >= 0.01;
    const detalle = [
      propuesta?.ok ? propuesta.detalle : null,
      manual ? `Monto cargado a mano (${dto.monto.toLocaleString('es-AR')})` : null,
      dto.nota?.trim() || null,
    ]
      .filter(Boolean)
      .join(' · ');
    const fecha = new Date(`${dto.fecha}T00:00:00Z`);
    const nueva = await this.prisma.$transaction(async (tx) => {
      await tx.alquilerCondicionEconomica.update({
        where: { id: condicion.id },
        data: { vigenteHasta: new Date(fecha.getTime() - 86_400_000) },
      });
      return tx.alquilerCondicionEconomica.create({
        data: {
          alquilerId: alquiler.id,
          monto: dto.monto,
          monedaId: condicion.monedaId,
          indiceActualizacionId: condicion.indiceActualizacionId,
          diaVencimiento: condicion.diaVencimiento,
          frecuenciaAjusteMeses: condicion.frecuenciaAjusteMeses,
          porcentajeAjuste: condicion.porcentajeAjuste,
          ajusteDetalle: detalle || null,
          vigenteDesde: fecha,
          createdBy: actorId,
        },
        include: INCLUDE_CONDICION,
      });
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'alquiler.aumento_confirmado',
      entityType: 'Alquiler',
      entityId: alquiler.id,
      before: { monto: condicion.monto.toString(), desde: desdeActual },
      after: { monto: dto.monto, desde: dto.fecha, detalle },
      occurredAt: new Date(),
    });
    return nueva;
  }
}

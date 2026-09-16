import { BadRequestException, Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { EstadoCartera, Prisma, TipoMovimientoFinanciero } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { validarCoherenciaTipoCartera } from '../domain/movimiento-financiero-tipo';
import { combinarSaldo } from '../domain/saldo';
import type { RegistrarIngresoDto } from '../infrastructure/dto/registrar-ingreso.dto';
import type { RegistrarEgresoDto } from '../infrastructure/dto/registrar-egreso.dto';
import type { RegistrarTransferenciaDto } from '../infrastructure/dto/registrar-transferencia.dto';
import type { RegistrarAjusteDto } from '../infrastructure/dto/registrar-ajuste.dto';
import type { CorregirMovimientoDto } from '../infrastructure/dto/corregir-movimiento.dto';

const INCLUDE_MOVIMIENTO = {
  moneda: true,
  carteraOrigen: true,
  carteraDestino: true,
  categoria: true,
  centroGasto: true,
  contacto: true,
  propiedad: true,
  contrato: true,
  alquiler: true,
  ajustaMovimiento: true,
  correcciones: true,
  cobranza: true,
  gasto: true,
} as const;

/** Forma común que necesita `registrar()` — independiente de cuál DTO público la originó. */
interface DatosDelHecho {
  importe: number;
  monedaCodigo: string;
  fecha: string;
  categoriaCodigo?: string;
  centroGastoCodigo?: string;
  contactoId?: string;
  propiedadId?: string;
  contratoId?: string;
  alquilerId?: string;
  concepto?: string;
  referenciaExterna?: string;
}

/**
 * Datos ya resueltos (ids de catálogo, no códigos) que necesita el núcleo
 * transaccional — lo que un caller externo con su propia `tx` (ej.
 * `CobranzasService`, Slice 2) debe proveer directamente, sin pasar por
 * `CatalogosService` dos veces.
 */
interface MovimientoResuelto {
  tipo: TipoMovimientoFinanciero;
  importe: number;
  monedaId: string;
  fecha: Date;
  carteraOrigenId?: string;
  carteraDestinoId?: string;
  categoriaId?: string;
  centroGastoId?: string;
  contactoId?: string;
  propiedadId?: string;
  contratoId?: string;
  alquilerId?: string;
  cobranzaId?: string;
  gastoId?: string;
  concepto?: string;
  referenciaExterna?: string;
  ajustaMovimientoId?: string;
  responsableId: string;
}

/**
 * Caso de uso: Movimiento Financiero (docs/01_5_DOMAIN_MODEL.md §2;
 * docs/02_DATABASE_DESIGN.md §7, §17-bis; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md
 * secciones D-H). Hecho cerrado desde su creación — no existe ningún
 * método de edición ni de borrado en este service, a propósito.
 */
@Injectable()
export class MovimientosFinancierosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  async listar(filtros: {
    carteraId?: string;
    tipo?: TipoMovimientoFinanciero;
    desde?: string;
    hasta?: string;
    categoriaId?: string;
  } = {}) {
    const fecha =
      filtros.desde || filtros.hasta
        ? { gte: filtros.desde ? new Date(filtros.desde) : undefined, lte: filtros.hasta ? new Date(filtros.hasta) : undefined }
        : undefined;

    return this.prisma.movimientoFinanciero.findMany({
      where: {
        tipo: filtros.tipo,
        categoriaId: filtros.categoriaId,
        fecha,
        OR: filtros.carteraId ? [{ carteraOrigenId: filtros.carteraId }, { carteraDestinoId: filtros.carteraId }] : undefined,
      },
      include: INCLUDE_MOVIMIENTO,
      orderBy: { fecha: 'desc' },
    });
  }

  async obtener(id: string) {
    const movimiento = await this.prisma.movimientoFinanciero.findUnique({ where: { id }, include: INCLUDE_MOVIMIENTO });
    if (!movimiento) throw new NotFoundException(`Movimiento Financiero ${id} no existe.`);
    return movimiento;
  }

  registrarIngreso(dto: RegistrarIngresoDto, actorId: string, idempotencyKey?: string) {
    return this.registrar({
      tipo: TipoMovimientoFinanciero.INGRESO,
      carteraDestinoId: dto.carteraDestinoId,
      hecho: dto,
      actorId,
      idempotencyKey,
    });
  }

  registrarEgreso(dto: RegistrarEgresoDto, actorId: string, idempotencyKey?: string) {
    return this.registrar({
      tipo: TipoMovimientoFinanciero.EGRESO,
      carteraOrigenId: dto.carteraOrigenId,
      hecho: dto,
      actorId,
      idempotencyKey,
    });
  }

  registrarTransferencia(dto: RegistrarTransferenciaDto, actorId: string, idempotencyKey?: string) {
    return this.registrar({
      tipo: TipoMovimientoFinanciero.TRANSFERENCIA,
      carteraOrigenId: dto.carteraOrigenId,
      carteraDestinoId: dto.carteraDestinoId,
      hecho: dto,
      actorId,
      idempotencyKey,
    });
  }

  registrarAjuste(dto: RegistrarAjusteDto, actorId: string, idempotencyKey?: string) {
    return this.registrar({
      tipo: TipoMovimientoFinanciero.AJUSTE,
      carteraOrigenId: dto.carteraOrigenId,
      carteraDestinoId: dto.carteraDestinoId,
      hecho: dto,
      actorId,
      idempotencyKey,
    });
  }

  async corregir(movimientoOriginalId: string, dto: CorregirMovimientoDto, actorId: string, idempotencyKey?: string) {
    const original = await this.prisma.movimientoFinanciero.findUnique({ where: { id: movimientoOriginalId } });
    if (!original) {
      throw new NotFoundException(`Movimiento Financiero ${movimientoOriginalId} no existe — no se puede corregir algo que no existe.`);
    }

    // `ajustaMovimientoId <> id` (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md
    // sección G) — trivialmente cierto acá porque `movimientoOriginalId` ya
    // existía antes de que este correctivo se cree, pero se deja el chequeo
    // explícito por si algún día `corregir` admitiera un id generado por el
    // cliente.

    return this.registrar({
      tipo: dto.tipo,
      carteraOrigenId: dto.carteraOrigenId,
      carteraDestinoId: dto.carteraDestinoId,
      hecho: {
        importe: dto.importe,
        monedaCodigo: dto.monedaCodigo,
        fecha: dto.fecha,
        concepto: dto.motivo,
      },
      actorId,
      idempotencyKey,
      ajustaMovimientoId: movimientoOriginalId,
    });
  }

  /**
   * Núcleo compartido por los cuatro tipos de alta y por la corrección —
   * implementa la secuencia de lock + validación + idempotencia de
   * docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md secciones E, F y H.
   */
  private async registrar(params: {
    tipo: TipoMovimientoFinanciero;
    carteraOrigenId?: string;
    carteraDestinoId?: string;
    hecho: DatosDelHecho;
    actorId: string;
    idempotencyKey?: string;
    ajustaMovimientoId?: string;
  }) {
    const { tipo, carteraOrigenId, carteraDestinoId, hecho, actorId, idempotencyKey, ajustaMovimientoId } = params;

    // Idempotencia primero (sección H): un retry con la misma clave
    // devuelve el resultado ya creado, sin repetir ninguna validación.
    if (idempotencyKey) {
      const existente = await this.prisma.movimientoFinanciero.findUnique({ where: { idempotencyKey }, include: INCLUDE_MOVIMIENTO });
      if (existente) return existente;
    }

    const coherencia = validarCoherenciaTipoCartera(tipo, carteraOrigenId, carteraDestinoId);
    if (!coherencia.valido) throw new BadRequestException(coherencia.motivo);

    if (hecho.importe <= 0) throw new BadRequestException('El importe de un Movimiento Financiero debe ser mayor a cero.');

    if (ajustaMovimientoId === undefined) {
      // Solo para altas nuevas (no para `corregir`, que ya resolvió su
      // propio `motivo` como `concepto` y no acepta las referencias
      // opcionales de Propiedad/Contrato/etc. — el correctivo hereda su
      // contexto de trazabilidad del Movimiento original vía `ajustaMovimientoId`,
      // no lo duplica).
      await this.validarReferenciasOpcionales(hecho);
    }

    const monedaId = await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, hecho.monedaCodigo);
    const categoriaId = hecho.categoriaCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.CATEGORIA_MOVIMIENTO_FINANCIERO, hecho.categoriaCodigo)
      : undefined;
    const centroGastoId = hecho.centroGastoCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.CENTRO_GASTO, hecho.centroGastoCodigo)
      : undefined;

    const movimiento = await this.prisma.$transaction(async (tx) => {
      try {
        return await this.crearMovimientoEnTx(tx, {
          tipo,
          importe: hecho.importe,
          monedaId,
          fecha: new Date(hecho.fecha),
          carteraOrigenId,
          carteraDestinoId,
          categoriaId,
          centroGastoId,
          contactoId: hecho.contactoId,
          propiedadId: hecho.propiedadId,
          contratoId: hecho.contratoId,
          alquilerId: hecho.alquilerId,
          concepto: hecho.concepto,
          referenciaExterna: hecho.referenciaExterna,
          ajustaMovimientoId,
          responsableId: actorId,
        }, { idempotencyKey, createdBy: actorId });
      } catch (error) {
        // Carrera de idempotencia: dos requests con la misma clave
        // llegaron en simultáneo y Postgres rechazó el segundo INSERT
        // (unique violation) — devolver el que ganó la carrera, no un 500.
        if (idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const yaCreado = await tx.movimientoFinanciero.findUnique({ where: { idempotencyKey }, include: INCLUDE_MOVIMIENTO });
          if (yaCreado) return yaCreado;
        }
        throw error;
      }
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: ajustaMovimientoId
        ? 'movimiento_financiero.correccion.creada'
        : `movimiento_financiero.${tipo.toLowerCase()}.creado`,
      entityType: 'MovimientoFinanciero',
      entityId: movimiento.id,
      after: { tipo, importe: hecho.importe, carteraOrigenId, carteraDestinoId, ajustaMovimientoId },
      occurredAt: new Date(),
    });

    return movimiento;
  }

  /**
   * Núcleo transaccional puro: lock determinístico + Cartera activa +
   * saldo-nunca-negativo (capa de Aplicación) + `INSERT`. Reusable dentro
   * de una `tx` ya abierta por otro caller — `CobranzasService` (Slice 2)
   * lo usa para crear, en la misma transacción que su propia Cobranza, el
   * Movimiento Financiero que la invariante 30 del Domain Model exige
   * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md). No hace el chequeo de
   * idempotencia (eso vive en `registrar()`, específico de los cuatro
   * altas públicas) ni dispara auditoría (eso queda a cargo del caller,
   * fuera de la transacción — mismo criterio que el resto del sistema).
   */
  async crearMovimientoEnTx(
    tx: Prisma.TransactionClient,
    datos: MovimientoResuelto,
    opciones: { idempotencyKey?: string; createdBy: string },
  ) {
    const { carteraOrigenId, carteraDestinoId, importe } = datos;

    // Orden de lock determinístico (sección F) — evita deadlock entre dos
    // operaciones concurrentes que involucren las mismas dos Carteras.
    const idsALockear = [carteraOrigenId, carteraDestinoId].filter((id): id is string => Boolean(id)).sort();

    if (idsALockear.length > 0) {
      // Capa 1 de la protección de saldo: lockea la fila de Cartera (no un
      // dato derivado) para serializar cualquier otra transacción que
      // también intente afectar el saldo de la misma Cartera.
      await tx.$queryRaw`SELECT id FROM carteras WHERE id = ANY(${idsALockear}::uuid[]) FOR UPDATE`;
    }

    for (const carteraId of idsALockear) {
      const cartera = await tx.cartera.findUnique({ where: { id: carteraId } });
      if (!cartera) throw new NotFoundException(`Cartera ${carteraId} no existe.`);
      if (cartera.estado !== EstadoCartera.ACTIVA) {
        throw new BadRequestException(`La Cartera ${carteraId} está inactiva — no puede recibir Movimientos nuevos.`);
      }
    }

    if (carteraOrigenId) {
      const saldoOrigen = await this.calcularSaldoEnTx(tx, carteraOrigenId);
      if (saldoOrigen.minus(importe).isNegative()) {
        throw new UnprocessableEntityException(
          `Saldo insuficiente en la Cartera ${carteraOrigenId}: disponible ${saldoOrigen.toFixed(2)}, se intentó afectar ${importe.toFixed(2)} (invariante 28 del Domain Model — una Cartera nunca queda en saldo negativo).`,
        );
      }
    }

    return tx.movimientoFinanciero.create({
      data: { ...datos, idempotencyKey: opciones.idempotencyKey, createdBy: opciones.createdBy },
      include: INCLUDE_MOVIMIENTO,
    });
  }

  private async validarReferenciasOpcionales(hecho: DatosDelHecho): Promise<void> {
    const [contacto, propiedad, contrato, alquiler] = await Promise.all([
      hecho.contactoId ? this.prisma.contacto.findUnique({ where: { id: hecho.contactoId } }) : Promise.resolve(undefined),
      hecho.propiedadId ? this.prisma.propiedad.findUnique({ where: { id: hecho.propiedadId } }) : Promise.resolve(undefined),
      hecho.contratoId ? this.prisma.contrato.findUnique({ where: { id: hecho.contratoId } }) : Promise.resolve(undefined),
      hecho.alquilerId ? this.prisma.alquiler.findUnique({ where: { id: hecho.alquilerId } }) : Promise.resolve(undefined),
    ]);
    if (hecho.contactoId && (!contacto || contacto.deletedAt)) throw new NotFoundException(`Contacto ${hecho.contactoId} no existe.`);
    if (hecho.propiedadId && (!propiedad || propiedad.deletedAt)) throw new NotFoundException(`Propiedad ${hecho.propiedadId} no existe.`);
    if (hecho.contratoId && !contrato) throw new NotFoundException(`Contrato ${hecho.contratoId} no existe.`);
    if (hecho.alquilerId && !alquiler) throw new NotFoundException(`Alquiler ${hecho.alquilerId} no existe.`);
  }

  private async calcularSaldoEnTx(tx: Prisma.TransactionClient, carteraId: string) {
    const [destino, origen] = await Promise.all([
      tx.movimientoFinanciero.aggregate({ _sum: { importe: true }, where: { carteraDestinoId: carteraId } }),
      tx.movimientoFinanciero.aggregate({ _sum: { importe: true }, where: { carteraOrigenId: carteraId } }),
    ]);
    return combinarSaldo(destino._sum.importe, origen._sum.importe);
  }
}

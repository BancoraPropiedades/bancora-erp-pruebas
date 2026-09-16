import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PagadorGasto, Prisma, TipoMovimientoFinanciero } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { MovimientosFinancierosService } from './movimientos-financieros.service';
import type { CrearGastoDto } from '../infrastructure/dto/crear-gasto.dto';
import type { CorregirGastoDto } from '../infrastructure/dto/corregir-gasto.dto';

const INCLUDE_GASTO = {
  propiedad: true,
  contrato: true,
  categoria: true,
  moneda: true,
  movimientos: true,
  ajustaGasto: true,
  correcciones: true,
} as const;

/**
 * Caso de uso: Gasto (docs/01_5_DOMAIN_MODEL.md §2 v1.6; docs/02_DATABASE_DESIGN.md
 * §7/§17-ter v1.5; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md). A
 * diferencia de Cobranza, el Movimiento Financiero es OPCIONAL — solo se
 * crea (un EGRESO, en la misma transacción) cuando `pagador = BANCORA`;
 * si el Inquilino o el Propietario pagaron directo, el Gasto queda válido
 * y trazable sin ningún Movimiento.
 */
@Injectable()
export class GastosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly movimientos: MovimientosFinancierosService,
    private readonly audit: AuditService,
  ) {}

  async listar(filtros: { propiedadId?: string; contratoId?: string; desde?: string; hasta?: string } = {}) {
    return this.prisma.gasto.findMany({
      where: {
        propiedadId: filtros.propiedadId,
        contratoId: filtros.contratoId,
        fecha:
          filtros.desde || filtros.hasta
            ? { gte: filtros.desde ? new Date(filtros.desde) : undefined, lte: filtros.hasta ? new Date(filtros.hasta) : undefined }
            : undefined,
      },
      include: INCLUDE_GASTO,
      orderBy: { fecha: 'desc' },
    });
  }

  async obtener(id: string) {
    const gasto = await this.prisma.gasto.findUnique({ where: { id }, include: INCLUDE_GASTO });
    if (!gasto) throw new NotFoundException(`Gasto ${id} no existe.`);
    return gasto;
  }

  async crear(dto: CrearGastoDto, actorId: string, idempotencyKey?: string) {
    if (idempotencyKey) {
      const existente = await this.prisma.gasto.findUnique({ where: { idempotencyKey }, include: INCLUDE_GASTO });
      if (existente) return existente;
    }

    this.validarCarteraSegunPagador(dto.pagador, dto.carteraOrigenId);

    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: dto.propiedadId } });
    if (!propiedad || propiedad.deletedAt) throw new NotFoundException(`Propiedad ${dto.propiedadId} no existe.`);
    if (dto.contratoId) {
      const contrato = await this.prisma.contrato.findUnique({ where: { id: dto.contratoId } });
      if (!contrato) throw new NotFoundException(`Contrato ${dto.contratoId} no existe.`);
    }

    const monedaId = await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.monedaCodigo);
    const categoriaId = dto.categoriaCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.CATEGORIA_MOVIMIENTO_FINANCIERO, dto.categoriaCodigo)
      : undefined;

    const gasto = await this.prisma.$transaction(async (tx) => {
      let creado;
      try {
        creado = await tx.gasto.create({
          data: {
            propiedadId: dto.propiedadId,
            contratoId: dto.contratoId,
            fecha: new Date(dto.fecha),
            categoriaId,
            importe: dto.importe,
            monedaId,
            porcentajeResponsablePropietario: dto.porcentajeResponsablePropietario,
            pagador: dto.pagador,
            idempotencyKey,
            responsableId: actorId,
            createdBy: actorId,
          },
        });
      } catch (error) {
        if (idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const yaCreado = await tx.gasto.findUnique({ where: { idempotencyKey }, include: INCLUDE_GASTO });
          if (yaCreado) return yaCreado;
        }
        throw error;
      }

      // Solo si Bancora pagó de inmediato hay un hecho de caja real —
      // casos A/D de docs/02_DATABASE_DESIGN.md §17-ter.
      if (dto.pagador === PagadorGasto.BANCORA) {
        await this.movimientos.crearMovimientoEnTx(
          tx,
          {
            tipo: TipoMovimientoFinanciero.EGRESO,
            importe: dto.importe,
            monedaId,
            fecha: new Date(dto.fecha),
            carteraOrigenId: dto.carteraOrigenId,
            propiedadId: dto.propiedadId,
            contratoId: dto.contratoId,
            categoriaId,
            gastoId: creado.id,
            concepto: 'Gasto',
            responsableId: actorId,
          },
          { createdBy: actorId },
        );
      }

      return tx.gasto.findUniqueOrThrow({ where: { id: creado.id }, include: INCLUDE_GASTO });
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'gasto.creado',
      entityType: 'Gasto',
      entityId: gasto.id,
      after: { propiedadId: dto.propiedadId, importe: dto.importe, porcentajeResponsablePropietario: dto.porcentajeResponsablePropietario, pagador: dto.pagador },
      occurredAt: new Date(),
    });
    return gasto;
  }

  async corregir(gastoOriginalId: string, dto: CorregirGastoDto, actorId: string, idempotencyKey?: string) {
    const original = await this.prisma.gasto.findUnique({ where: { id: gastoOriginalId } });
    if (!original) throw new NotFoundException(`Gasto ${gastoOriginalId} no existe — no se puede corregir algo que no existe.`);

    if (idempotencyKey) {
      const existente = await this.prisma.gasto.findUnique({ where: { idempotencyKey }, include: INCLUDE_GASTO });
      if (existente) return existente;
    }

    this.validarCarteraSegunPagador(dto.pagador, dto.carteraOrigenId);

    const monedaId = await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.monedaCodigo);
    const categoriaId = dto.categoriaCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.CATEGORIA_MOVIMIENTO_FINANCIERO, dto.categoriaCodigo)
      : undefined;

    const correctivo = await this.prisma.$transaction(async (tx) => {
      let creado;
      try {
        creado = await tx.gasto.create({
          data: {
            propiedadId: original.propiedadId,
            contratoId: original.contratoId,
            fecha: new Date(dto.fecha),
            categoriaId,
            importe: dto.importe,
            monedaId,
            porcentajeResponsablePropietario: dto.porcentajeResponsablePropietario,
            pagador: dto.pagador,
            ajustaGastoId: gastoOriginalId,
            idempotencyKey,
            responsableId: actorId,
            createdBy: actorId,
          },
        });
      } catch (error) {
        if (idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const yaCreado = await tx.gasto.findUnique({ where: { idempotencyKey }, include: INCLUDE_GASTO });
          if (yaCreado) return yaCreado;
        }
        throw error;
      }

      if (dto.pagador === PagadorGasto.BANCORA) {
        await this.movimientos.crearMovimientoEnTx(
          tx,
          {
            tipo: TipoMovimientoFinanciero.EGRESO,
            importe: dto.importe,
            monedaId,
            fecha: new Date(dto.fecha),
            carteraOrigenId: dto.carteraOrigenId,
            propiedadId: original.propiedadId,
            contratoId: original.contratoId ?? undefined,
            categoriaId,
            gastoId: creado.id,
            concepto: `Corrección de Gasto — ${dto.motivo}`,
            responsableId: actorId,
          },
          { createdBy: actorId },
        );
      }

      return tx.gasto.findUniqueOrThrow({ where: { id: creado.id }, include: INCLUDE_GASTO });
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'gasto.correccion.creada',
      entityType: 'Gasto',
      entityId: correctivo.id,
      after: { ajustaGastoId: gastoOriginalId, importe: dto.importe, motivo: dto.motivo },
      occurredAt: new Date(),
    });
    return correctivo;
  }

  private validarCarteraSegunPagador(pagador: PagadorGasto, carteraOrigenId: string | undefined): void {
    if (pagador === PagadorGasto.BANCORA && !carteraOrigenId) {
      throw new BadRequestException('Un Gasto con `pagador=BANCORA` exige `carteraOrigenId` — de ahí sale el dinero.');
    }
    if (pagador !== PagadorGasto.BANCORA && carteraOrigenId) {
      throw new BadRequestException('`carteraOrigenId` solo aplica cuando `pagador=BANCORA` — si pagó el Inquilino o el Propietario, el dinero no pasó por ninguna Cartera de Bancora.');
    }
  }
}

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TipoMovimientoFinanciero } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { MovimientosFinancierosService } from './movimientos-financieros.service';
import { primerDiaDelMes } from '../domain/periodo';
import type { CrearCobranzaDto } from '../infrastructure/dto/crear-cobranza.dto';
import type { CorregirCobranzaDto } from '../infrastructure/dto/corregir-cobranza.dto';

const INCLUDE_COBRANZA = {
  alquiler: true,
  contrato: true,
  moneda: true,
  concepto: true,
  metodoPago: true,
  movimientos: true,
  ajustaCobranza: true,
  correcciones: true,
} as const;

/**
 * Caso de uso: Cobranza (docs/01_5_DOMAIN_MODEL.md §2; docs/02_DATABASE_DESIGN.md
 * §7; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md). Nace siempre atada a un
 * Movimiento Financiero real, creados ambos en una única transacción
 * (invariante 30 del Domain Model) — nunca una Cobranza "huérfana" de
 * tesorería.
 */
@Injectable()
export class CobranzasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly movimientos: MovimientosFinancierosService,
    private readonly audit: AuditService,
  ) {}

  async listar(filtros: { alquilerId?: string; contratoId?: string; periodoDesde?: string; periodoHasta?: string } = {}) {
    return this.prisma.cobranza.findMany({
      where: {
        alquilerId: filtros.alquilerId,
        contratoId: filtros.contratoId,
        periodoDevengado:
          filtros.periodoDesde || filtros.periodoHasta
            ? { gte: filtros.periodoDesde ? primerDiaDelMes(filtros.periodoDesde) : undefined, lte: filtros.periodoHasta ? primerDiaDelMes(filtros.periodoHasta) : undefined }
            : undefined,
      },
      include: INCLUDE_COBRANZA,
      orderBy: { periodoDevengado: 'desc' },
    });
  }

  async obtener(id: string) {
    const cobranza = await this.prisma.cobranza.findUnique({ where: { id }, include: INCLUDE_COBRANZA });
    if (!cobranza) throw new NotFoundException(`Cobranza ${id} no existe.`);
    return cobranza;
  }

  async crear(dto: CrearCobranzaDto, actorId: string, idempotencyKey?: string) {
    if (idempotencyKey) {
      const existente = await this.prisma.cobranza.findUnique({ where: { idempotencyKey }, include: INCLUDE_COBRANZA });
      if (existente) return existente;
    }

    // Invariante 4 del Domain Model: alquilerId XOR contratoId.
    if ((dto.alquilerId === undefined) === (dto.contratoId === undefined)) {
      throw new BadRequestException('Una Cobranza debe indicar exactamente uno de `alquilerId` o `contratoId`, nunca ambos ni ninguno.');
    }
    if (dto.alquilerId) {
      const alquiler = await this.prisma.alquiler.findUnique({ where: { id: dto.alquilerId } });
      if (!alquiler) throw new NotFoundException(`Alquiler ${dto.alquilerId} no existe.`);
    }
    if (dto.contratoId) {
      const contrato = await this.prisma.contrato.findUnique({ where: { id: dto.contratoId } });
      if (!contrato) throw new NotFoundException(`Contrato ${dto.contratoId} no existe.`);
    }

    const [monedaId, conceptoId, metodoPagoId] = await Promise.all([
      this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.monedaCodigo),
      this.catalogos.obtenerId(CATALOGO_TIPOS.CONCEPTO_COBRANZA, dto.conceptoCodigo),
      this.catalogos.obtenerId(CATALOGO_TIPOS.METODO_PAGO, dto.metodoPagoCodigo),
    ]);

    const cobranza = await this.prisma.$transaction(async (tx) => {
      let creada;
      try {
        creada = await tx.cobranza.create({
          data: {
            alquilerId: dto.alquilerId,
            contratoId: dto.contratoId,
            importe: dto.importe,
            monedaId,
            fechaCobro: new Date(dto.fechaCobro),
            periodoDevengado: primerDiaDelMes(dto.periodoDevengado),
            conceptoId,
            metodoPagoId,
            idempotencyKey,
            responsableId: actorId,
            createdBy: actorId,
          },
        });
      } catch (error) {
        // Carrera de idempotencia — mismo criterio que MovimientosFinancierosService.
        if (idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const yaCreada = await tx.cobranza.findUnique({ where: { idempotencyKey }, include: INCLUDE_COBRANZA });
          if (yaCreada) return yaCreada;
        }
        throw error;
      }

      // El Movimiento Financiero real — invariante 30: no diferible, misma transacción.
      await this.movimientos.crearMovimientoEnTx(
        tx,
        {
          tipo: TipoMovimientoFinanciero.INGRESO,
          importe: dto.importe,
          monedaId,
          fecha: new Date(dto.fechaCobro),
          carteraDestinoId: dto.carteraDestinoId,
          alquilerId: dto.alquilerId,
          contratoId: dto.contratoId,
          cobranzaId: creada.id,
          concepto: 'Cobranza',
          responsableId: actorId,
        },
        { createdBy: actorId },
      );

      return tx.cobranza.findUniqueOrThrow({ where: { id: creada.id }, include: INCLUDE_COBRANZA });
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'cobranza.creada',
      entityType: 'Cobranza',
      entityId: cobranza.id,
      after: { alquilerId: dto.alquilerId, contratoId: dto.contratoId, importe: dto.importe, periodoDevengado: dto.periodoDevengado },
      occurredAt: new Date(),
    });
    return cobranza;
  }

  async corregir(cobranzaOriginalId: string, dto: CorregirCobranzaDto, actorId: string, idempotencyKey?: string) {
    const original = await this.prisma.cobranza.findUnique({ where: { id: cobranzaOriginalId } });
    if (!original) {
      throw new NotFoundException(`Cobranza ${cobranzaOriginalId} no existe — no se puede corregir algo que no existe.`);
    }
    if (original.anuladaAt) throw new BadRequestException('Esa cobranza está anulada: no se puede corregir.');

    if (idempotencyKey) {
      const existente = await this.prisma.cobranza.findUnique({ where: { idempotencyKey }, include: INCLUDE_COBRANZA });
      if (existente) return existente;
    }

    const [monedaId, conceptoId, metodoPagoId] = await Promise.all([
      this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.monedaCodigo),
      this.catalogos.obtenerId(CATALOGO_TIPOS.CONCEPTO_COBRANZA, dto.conceptoCodigo),
      this.catalogos.obtenerId(CATALOGO_TIPOS.METODO_PAGO, dto.metodoPagoCodigo),
    ]);

    const correctiva = await this.prisma.$transaction(async (tx) => {
      let creada;
      try {
        creada = await tx.cobranza.create({
          data: {
            // Hereda la operación inmobiliaria de la original — una corrección no cambia a qué Alquiler/Contrato pertenece el cobro.
            alquilerId: original.alquilerId,
            contratoId: original.contratoId,
            importe: dto.importe,
            monedaId,
            fechaCobro: new Date(dto.fechaCobro),
            periodoDevengado: primerDiaDelMes(dto.periodoDevengado),
            conceptoId,
            metodoPagoId,
            ajustaCobranzaId: cobranzaOriginalId,
            idempotencyKey,
            responsableId: actorId,
            createdBy: actorId,
          },
        });
      } catch (error) {
        if (idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const yaCreada = await tx.cobranza.findUnique({ where: { idempotencyKey }, include: INCLUDE_COBRANZA });
          if (yaCreada) return yaCreada;
        }
        throw error;
      }

      await this.movimientos.crearMovimientoEnTx(
        tx,
        {
          tipo: TipoMovimientoFinanciero.INGRESO,
          importe: dto.importe,
          monedaId,
          fecha: new Date(dto.fechaCobro),
          carteraDestinoId: dto.carteraDestinoId,
          alquilerId: original.alquilerId ?? undefined,
          contratoId: original.contratoId ?? undefined,
          cobranzaId: creada.id,
          concepto: `Corrección de Cobranza — ${dto.motivo}`,
          responsableId: actorId,
        },
        { createdBy: actorId },
      );

      return tx.cobranza.findUniqueOrThrow({ where: { id: creada.id }, include: INCLUDE_COBRANZA });
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'cobranza.correccion.creada',
      entityType: 'Cobranza',
      entityId: correctiva.id,
      after: { ajustaCobranzaId: cobranzaOriginalId, importe: dto.importe, motivo: dto.motivo },
      occurredAt: new Date(),
    });
    return correctiva;
  }
}

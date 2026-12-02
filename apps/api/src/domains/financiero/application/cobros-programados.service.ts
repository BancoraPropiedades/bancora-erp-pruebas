import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoCobroProgramado, type Prisma } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CobranzasService } from './cobranzas.service';

const INCLUDE = {
  contrato: {
    select: {
      id: true,
      tipoContrato: true,
      propiedad: { select: { id: true, direccionCalle: true, direccionAltura: true, direccionUnidad: true } },
    },
  },
  contacto: { select: { id: true, nombreCompleto: true, telefono: true } },
  concepto: true,
  moneda: true,
  metodoPago: true,
  cobranza: { select: { id: true, fechaCobro: true } },
} as const;

/** "Hoy" en Argentina como fecha (las columnas son `@db.Date`). */
const hoyArgentina = (ahora = new Date()) =>
  new Date(`${new Date(ahora.getTime() - 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`);

export type VistaCobros = 'vencidos' | 'proximos' | 'pendientes' | 'cobrados' | 'todos';

/**
 * Agenda de cobros de Tesorería (2026-12-02, pedido del usuario: vincular
 * el depósito en garantía y sus cuotas con los cobros). Cada cuota programada
 * desde un contrato (depósito por persona, comisión única) se salda al
 * registrar la cobranza real, que entra a una cartera como cualquier otra.
 */
@Injectable()
export class CobrosProgramadosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cobranzas: CobranzasService,
    private readonly audit: AuditService,
  ) {}

  listar(filtros: { vista?: VistaCobros; contratoId?: string }) {
    const hoy = hoyArgentina();
    const en30 = new Date(hoy.getTime() + 30 * 86_400_000);
    const where: Prisma.CobroProgramadoWhereInput = { contratoId: filtros.contratoId };
    switch (filtros.vista ?? 'pendientes') {
      case 'vencidos':
        Object.assign(where, { estado: EstadoCobroProgramado.PENDIENTE, vencimiento: { lt: hoy } });
        break;
      case 'proximos':
        Object.assign(where, { estado: EstadoCobroProgramado.PENDIENTE, vencimiento: { gte: hoy, lte: en30 } });
        break;
      case 'pendientes':
        Object.assign(where, { estado: EstadoCobroProgramado.PENDIENTE });
        break;
      case 'cobrados':
        Object.assign(where, { estado: EstadoCobroProgramado.COBRADO });
        break;
      default:
        break;
    }
    return this.prisma.cobroProgramado.findMany({
      where,
      include: INCLUDE,
      orderBy: filtros.vista === 'cobrados' ? [{ updatedAt: 'desc' }] : [{ vencimiento: 'asc' }, { cuota: 'asc' }],
      take: 300,
    });
  }

  /** Cuántos vencieron y cuántos vencen hoy (para la campana). */
  async resumen(ahora = new Date()) {
    const hoy = hoyArgentina(ahora);
    const [vencidos, hoyVencen] = await Promise.all([
      this.prisma.cobroProgramado.count({ where: { estado: EstadoCobroProgramado.PENDIENTE, vencimiento: { lt: hoy } } }),
      this.prisma.cobroProgramado.count({ where: { estado: EstadoCobroProgramado.PENDIENTE, vencimiento: hoy } }),
    ]);
    return { vencidos, hoyVencen };
  }

  /**
   * Registra el cobro de una cuota: crea la Cobranza (con su movimiento en la
   * cartera) y deja la cuota saldada. Idempotente por cuota: reintentar no
   * cobra dos veces.
   */
  async cobrar(id: string, dto: { carteraDestinoId: string; fechaCobro: string; metodoPagoCodigo?: string }, actorId: string) {
    const cuota = await this.prisma.cobroProgramado.findUnique({ where: { id }, include: INCLUDE });
    if (!cuota) throw new NotFoundException('Ese cobro programado no existe.');
    if (cuota.estado === EstadoCobroProgramado.ANULADO) throw new ConflictException('Ese cobro fue anulado.');
    if (cuota.estado === EstadoCobroProgramado.COBRADO) throw new ConflictException('Ese cobro ya está registrado.');
    const metodoPagoCodigo = dto.metodoPagoCodigo ?? cuota.metodoPago?.codigo;
    if (!metodoPagoCodigo) throw new BadRequestException('Indicá cómo se pagó.');

    const cobranza = await this.cobranzas.crear(
      {
        contratoId: cuota.contratoId,
        carteraDestinoId: dto.carteraDestinoId,
        importe: Number(cuota.importe),
        monedaCodigo: cuota.moneda.codigo,
        fechaCobro: dto.fechaCobro,
        periodoDevengado: cuota.vencimiento.toISOString().slice(0, 10),
        conceptoCodigo: cuota.concepto.codigo,
        metodoPagoCodigo,
      },
      actorId,
      `cobro-programado:${id}`,
    );
    const saldada = await this.prisma.cobroProgramado.update({
      where: { id },
      data: { estado: EstadoCobroProgramado.COBRADO, cobranzaId: cobranza.id, updatedBy: actorId },
      include: INCLUDE,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'cobro_programado.cobrado',
      entityType: 'CobroProgramado',
      entityId: id,
      after: { cobranzaId: cobranza.id, importe: cuota.importe.toString(), moneda: cuota.moneda.codigo },
      occurredAt: new Date(),
    });
    return saldada;
  }

  async anular(id: string, actorId: string) {
    const cuota = await this.prisma.cobroProgramado.findUnique({ where: { id } });
    if (!cuota) throw new NotFoundException('Ese cobro programado no existe.');
    if (cuota.estado !== EstadoCobroProgramado.PENDIENTE) throw new ConflictException('Solo se anula un cobro pendiente.');
    const anulada = await this.prisma.cobroProgramado.update({
      where: { id },
      data: { estado: EstadoCobroProgramado.ANULADO, updatedBy: actorId },
      include: INCLUDE,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'cobro_programado.anulado',
      entityType: 'CobroProgramado',
      entityId: id,
      occurredAt: new Date(),
    });
    return anulada;
  }
}

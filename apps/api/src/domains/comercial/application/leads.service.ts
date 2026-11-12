import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { TipoEntidadRevisada } from '@prisma/client';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { camposCambiados, RevisionesService } from '@domains/plataforma/application/revisiones.service';
import {
  CATALOGO_TIPOS,
  ESTADO_LEAD,
  type EstadoLeadCodigo,
} from '@domains/plataforma/domain/catalogo-tipos.const';
import {
  esEstadoCerrado,
  MotivoPerdidaRequeridoError,
  TransicionLeadInvalidaError,
  validarMotivoPerdida,
  validarTransicionLead,
} from '../domain/lead-transiciones';
import type { AsignarAgenteLeadDto } from '../infrastructure/dto/asignar-agente-lead.dto';
import type { CambiarEstadoLeadDto } from '../infrastructure/dto/cambiar-estado-lead.dto';
import type { CrearLeadDto } from '../infrastructure/dto/crear-lead.dto';
import type { ActualizarLeadDto } from '../infrastructure/dto/actualizar-lead.dto';

const INCLUDE_LEAD = {
  contacto: true,
  origen: true,
  estado: true,
  prioridad: true,
  motivoPerdida: true,
  _count: { select: { consultas: true } },
} as const;

/**
 * Caso de uso: ciclo de vida de Lead (docs/01_5_DOMAIN_MODEL.md v1.4;
 * docs/02_DATABASE_DESIGN.md §29.1). Toda mutación queda en `Auditoria`
 * (docs/01_SYSTEM_ARCHITECTURE.md §14) — es lo que reemplaza, por ahora, a
 * un historial de estado dedicado (no existe tabla de historial de Lead;
 * la fuente de verdad de "cuándo pasó de X a Y" es la auditoría).
 */
@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
    private readonly revisiones: RevisionesService,
  ) {}

  async crear(dto: CrearLeadDto, actorId: string) {
    await this.exigirAgenteActivo(dto.agenteAsignadoId);
    const [origenId, estadoId, prioridadId] = await Promise.all([
      this.catalogos.obtenerId(CATALOGO_TIPOS.ORIGEN_LEAD, dto.origenCodigo),
      this.catalogos.obtenerId(CATALOGO_TIPOS.ESTADO_LEAD, ESTADO_LEAD.NUEVO),
      dto.prioridadCodigo
        ? this.catalogos.obtenerId(CATALOGO_TIPOS.PRIORIDAD_LEAD, dto.prioridadCodigo)
        : Promise.resolve(undefined),
    ]);
    const lead = await this.prisma.lead.create({
      data: {
        contactoId: dto.contactoId,
        origenId,
        estadoId,
        prioridadId,
        agenteAsignadoId: dto.agenteAsignadoId,
        descripcion: limpiarDescripcion(dto.descripcion),
        createdBy: actorId,
        updatedBy: actorId,
      },
      include: INCLUDE_LEAD,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'lead.creado',
      entityType: 'Lead',
      entityId: lead.id,
      after: { contactoId: dto.contactoId, origen: dto.origenCodigo, estado: ESTADO_LEAD.NUEVO },
      occurredAt: new Date(),
    });
    return lead;
  }

  listar(filtros: { contactoId?: string; estadoCodigo?: string; agenteAsignadoId?: string; sinAgente?: boolean }) {
    return this.prisma.lead.findMany({
      where: {
        contactoId: filtros.contactoId,
        agenteAsignadoId: filtros.sinAgente ? null : filtros.agenteAsignadoId,
        estado: filtros.estadoCodigo ? { codigo: filtros.estadoCodigo } : undefined,
      },
      include: INCLUDE_LEAD,
      orderBy: { createdAt: 'desc' },
    });
  }

  async obtener(id: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id },
      include: { ...INCLUDE_LEAD, consultas: { orderBy: { fecha: 'desc' } } },
    });
    if (!lead) throw new NotFoundException(`Lead ${id} no existe.`);
    return lead;
  }

  private async obtenerConEstado(id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id }, include: { estado: true } });
    if (!lead) throw new NotFoundException(`Lead ${id} no existe.`);
    return lead;
  }

  async actualizar(id: string, dto: ActualizarLeadDto, actorId: string) {
    const anterior = await this.obtenerConEstado(id);
    const prioridadId = dto.prioridadCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.PRIORIDAD_LEAD, dto.prioridadCodigo)
      : undefined;
    const descripcion = dto.descripcion === undefined ? undefined : limpiarDescripcion(dto.descripcion);
    // La descripción anterior queda en el historial (2026-11-12, fase 5 del plan de mejoras).
    const cambios = camposCambiados({ descripcion: anterior.descripcion }, { descripcion });
    const lead = await this.prisma.$transaction(async (tx) => {
      if (anterior.descripcion !== null) {
        await this.revisiones.registrar(tx, { tipo: TipoEntidadRevisada.LEAD, id }, cambios, actorId);
      }
      return tx.lead.update({
        where: { id },
        data: { prioridadId, descripcion, updatedBy: actorId },
        include: INCLUDE_LEAD,
      });
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'lead.actualizado',
      entityType: 'Lead',
      entityId: id,
      // El texto de la descripción no va a la auditoría: solo que cambió.
      after: { prioridad: dto.prioridadCodigo, descripcionModificada: dto.descripcion !== undefined || undefined },
      occurredAt: new Date(),
    });
    return lead;
  }

  async cambiarEstado(id: string, dto: CambiarEstadoLeadDto, actorId: string) {
    const lead = await this.obtenerConEstado(id);
    const desde = lead.estado.codigo as EstadoLeadCodigo;
    const hacia = dto.estadoCodigo as EstadoLeadCodigo;

    const motivoPerdidaId = dto.motivoPerdidaCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MOTIVO_PERDIDA_LEAD, dto.motivoPerdidaCodigo)
      : null;
    // Errores de dominio → 400 (antes llegaban como 500, 2026-09-24).
    try {
      validarTransicionLead(desde, hacia);
      validarMotivoPerdida(hacia, motivoPerdidaId);
    } catch (error) {
      if (
        error instanceof TransicionLeadInvalidaError ||
        error instanceof MotivoPerdidaRequeridoError
      ) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    const estadoId = await this.catalogos.obtenerId(CATALOGO_TIPOS.ESTADO_LEAD, hacia);
    const actualizado = await this.prisma.lead.update({
      where: { id },
      data: {
        estadoId,
        motivoPerdidaId,
        cerradoAt: esEstadoCerrado(hacia) ? new Date() : null,
        updatedBy: actorId,
      },
      include: INCLUDE_LEAD,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'lead.estado_cambiado',
      entityType: 'Lead',
      entityId: id,
      before: { estado: desde },
      after: { estado: hacia, motivoPerdida: dto.motivoPerdidaCodigo ?? null },
      occurredAt: new Date(),
    });
    return actualizado;
  }

  async asignarAgente(id: string, dto: AsignarAgenteLeadDto, actorId: string) {
    await this.obtenerConEstado(id);
    await this.exigirAgenteActivo(dto.agenteAsignadoId);
    const lead = await this.prisma.lead.update({
      where: { id },
      data: { agenteAsignadoId: dto.agenteAsignadoId, updatedBy: actorId },
      include: INCLUDE_LEAD,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'lead.agente_asignado',
      entityType: 'Lead',
      entityId: id,
      after: { agenteAsignadoId: dto.agenteAsignadoId },
      occurredAt: new Date(),
    });
    return lead;
  }

  /** El agente tiene que ser un usuario activo (no hay FK: ver la nota de `agenteAsignadoId` en el schema). */
  private async exigirAgenteActivo(usuarioId: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { deletedAt: true } });
    if (!usuario || usuario.deletedAt) throw new BadRequestException('El agente elegido no es un usuario activo.');
  }
}

/** Texto sin espacios de más; vacío = sin descripción. */
function limpiarDescripcion(texto: string | null | undefined): string | null {
  const limpio = texto?.trim();
  return limpio ? limpio : null;
}

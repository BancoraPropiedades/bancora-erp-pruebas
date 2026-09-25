import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoEventoAgenda, OrigenGoogleCalendarEvento } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { TransicionEventoAgendaInvalidaError, validarTransicionEventoAgenda } from '../domain/evento-agenda-transiciones';
import { GoogleCalendarSyncService } from './google-calendar-sync.service';
import type { CrearEventoAgendaDto } from '../infrastructure/dto/crear-evento-agenda.dto';
import type { ActualizarEventoAgendaDto } from '../infrastructure/dto/actualizar-evento-agenda.dto';
import type { CambiarEstadoEventoAgendaDto } from '../infrastructure/dto/cambiar-estado-evento-agenda.dto';
import type { ReprogramarEventoAgendaDto } from '../infrastructure/dto/reprogramar-evento-agenda.dto';

// `agenteAsignado` usa `select` explícito, no `include: true` — mismo
// motivo que `INCLUDE_TAREA` en tareas.service.ts (Usuario.passwordHash no
// debe viajar nunca en una respuesta de la API).
const INCLUDE_EVENTO_AGENDA = {
  tipoEvento: true,
  agenteAsignado: { select: { id: true, nombreCompleto: true, email: true, rolAcceso: true } },
  contacto: true,
  propiedad: true,
  contrato: true,
} as const;

/**
 * Caso de uso: Evento de Agenda (docs/01_5_DOMAIN_MODEL.md §3;
 * docs/02_DATABASE_DESIGN.md §`eventos_agenda`). No se elimina, transiciona
 * de estado; reprogramar cierra el evento actual y crea uno nuevo (ver
 * `domain/evento-agenda-transiciones.ts`).
 */
@Injectable()
export class EventosAgendaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
    private readonly googleSync: GoogleCalendarSyncService,
  ) {}

  async crear(dto: CrearEventoAgendaDto, actorId: string) {
    const tipoEventoId = await this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_EVENTO_AGENDA, dto.tipoEventoCodigo);
    const evento = await this.prisma.eventoAgenda.create({
      data: {
        tipoEventoId,
        titulo: dto.titulo,
        descripcion: dto.descripcion,
        fechaHora: new Date(dto.fechaHora),
        duracionMinutos: dto.duracionMinutos,
        estado: dto.estado ?? EstadoEventoAgenda.CONFIRMADO,
        agenteAsignadoId: dto.agenteAsignadoId,
        contactoId: dto.contactoId,
        propiedadId: dto.propiedadId,
        contratoId: dto.contratoId,
        createdBy: actorId,
        updatedBy: actorId,
      },
      include: INCLUDE_EVENTO_AGENDA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'evento_agenda.creado',
      entityType: 'EventoAgenda',
      entityId: evento.id,
      after: { titulo: dto.titulo, tipoEvento: dto.tipoEventoCodigo, fechaHora: dto.fechaHora, agenteAsignadoId: dto.agenteAsignadoId },
      occurredAt: new Date(),
    });
    await this.googleSync.eventoAgendaCreado(evento);
    return evento;
  }

  async listar(
    filtros: {
      agenteAsignadoId?: string;
      contactoId?: string;
      propiedadId?: string;
      contratoId?: string;
      estado?: EstadoEventoAgenda;
      desde?: string;
      hasta?: string;
    } = {},
  ) {
    const eventos = await this.prisma.eventoAgenda.findMany({
      where: {
        agenteAsignadoId: filtros.agenteAsignadoId,
        contactoId: filtros.contactoId,
        propiedadId: filtros.propiedadId,
        contratoId: filtros.contratoId,
        estado: filtros.estado,
        fechaHora:
          filtros.desde || filtros.hasta
            ? { gte: filtros.desde ? new Date(filtros.desde) : undefined, lte: filtros.hasta ? new Date(filtros.hasta) : undefined }
            : undefined,
      },
      include: INCLUDE_EVENTO_AGENDA,
      orderBy: { fechaHora: 'asc' },
    });
    // `origenGoogle`: el evento nació en Google Calendar y se importó (la UI lo distingue).
    const importados = await this.prisma.googleCalendarEvento.findMany({
      where: { origenTipo: OrigenGoogleCalendarEvento.EVENTO_AGENDA, importadoDeGoogle: true, origenId: { in: eventos.map((e) => e.id) } },
      select: { origenId: true },
    });
    const idsImportados = new Set(importados.map((m) => m.origenId));
    return eventos.map((evento) => ({ ...evento, origenGoogle: idsImportados.has(evento.id) }));
  }

  async obtener(id: string) {
    const evento = await this.prisma.eventoAgenda.findUnique({ where: { id }, include: INCLUDE_EVENTO_AGENDA });
    if (!evento) throw new NotFoundException(`Evento de Agenda ${id} no existe.`);
    return evento;
  }

  async actualizar(id: string, dto: ActualizarEventoAgendaDto, actorId: string) {
    const anterior = await this.obtener(id);
    const tipoEventoId = dto.tipoEventoCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_EVENTO_AGENDA, dto.tipoEventoCodigo)
      : undefined;
    const evento = await this.prisma.eventoAgenda.update({
      where: { id },
      data: {
        tipoEventoId,
        titulo: dto.titulo,
        descripcion: dto.descripcion,
        fechaHora: dto.fechaHora ? new Date(dto.fechaHora) : undefined,
        duracionMinutos: dto.duracionMinutos,
        agenteAsignadoId: dto.agenteAsignadoId,
        contactoId: dto.contactoId,
        propiedadId: dto.propiedadId,
        contratoId: dto.contratoId,
        updatedBy: actorId,
      },
      include: INCLUDE_EVENTO_AGENDA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'evento_agenda.actualizado',
      entityType: 'EventoAgenda',
      entityId: id,
      after: { ...dto },
      occurredAt: new Date(),
    });
    await this.googleSync.eventoAgendaActualizado(evento, anterior.agenteAsignadoId);
    return evento;
  }

  async cambiarEstado(id: string, dto: CambiarEstadoEventoAgendaDto, actorId: string) {
    const evento = await this.obtener(id);
    const hacia = dto.estado as EstadoEventoAgenda;
    this.validarTransicion(evento.estado, hacia);

    const actualizado = await this.prisma.eventoAgenda.update({
      where: { id },
      data: {
        estado: hacia,
        resultadoNotas: dto.resultadoNotas,
        updatedBy: actorId,
      },
      include: INCLUDE_EVENTO_AGENDA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'evento_agenda.estado_cambiado',
      entityType: 'EventoAgenda',
      entityId: id,
      before: { estado: evento.estado },
      after: { estado: hacia, resultadoNotas: dto.resultadoNotas ?? null },
      occurredAt: new Date(),
    });
    await this.googleSync.eventoAgendaEstadoCambiado(actualizado, dto.estado);
    return actualizado;
  }

  /**
   * Cierra el evento actual como REPROGRAMADO y crea uno nuevo vigente (mismo estado)
   * con la fecha nueva — nunca se sobrescribe `fechaHora` de un evento ya
   * planificado (ver `domain/evento-agenda-transiciones.ts`).
   */
  async reprogramar(id: string, dto: ReprogramarEventoAgendaDto, actorId: string) {
    const evento = await this.obtener(id);
    this.validarTransicion(evento.estado, EstadoEventoAgenda.REPROGRAMADO);

    const nuevo = await this.prisma.$transaction(async (tx) => {
      await tx.eventoAgenda.update({
        where: { id },
        data: { estado: EstadoEventoAgenda.REPROGRAMADO, updatedBy: actorId },
      });
      return tx.eventoAgenda.create({
        data: {
          tipoEventoId: evento.tipoEventoId,
          titulo: evento.titulo,
          descripcion: evento.descripcion,
          fechaHora: new Date(dto.nuevaFechaHora),
          duracionMinutos: evento.duracionMinutos,
          // La fila nueva sigue vigente con el mismo estado (Confirmado o Tentativo).
          estado: evento.estado,
          agenteAsignadoId: evento.agenteAsignadoId,
          contactoId: evento.contactoId,
          propiedadId: evento.propiedadId,
          contratoId: evento.contratoId,
          createdBy: actorId,
          updatedBy: actorId,
        },
        include: INCLUDE_EVENTO_AGENDA,
      });
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'evento_agenda.reprogramado',
      entityType: 'EventoAgenda',
      entityId: id,
      before: { fechaHora: evento.fechaHora },
      after: { fechaHoraNueva: dto.nuevaFechaHora, eventoNuevoId: nuevo.id },
      occurredAt: new Date(),
    });
    await this.googleSync.eventoAgendaReprogramado(id, nuevo);
    return nuevo;
  }

  private validarTransicion(desde: EstadoEventoAgenda, hacia: EstadoEventoAgenda): void {
    try {
      validarTransicionEventoAgenda(desde, hacia);
    } catch (error) {
      if (error instanceof TransicionEventoAgendaInvalidaError) throw new BadRequestException(error.message);
      throw error;
    }
  }
}

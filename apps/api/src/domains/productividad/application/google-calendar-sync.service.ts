import { Injectable, Logger } from '@nestjs/common';
import { EstadoEventoAgenda, OrigenGoogleCalendarEvento } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import {
  GoogleCalendarApiService,
  type EventoGoogleCalendarInput,
} from '@infrastructure/google-calendar/google-calendar-api.service';
import { GoogleCalendarConexionesService } from '@domains/plataforma/application/google-calendar-conexiones.service';
import type { EstadoCambiable } from '../infrastructure/dto/cambiar-estado-evento-agenda.dto';

interface TareaSync {
  id: string;
  titulo: string;
  descripcion: string | null;
  fechaVencimiento: Date | null;
  asignadoAId: string;
}

interface EventoAgendaSync {
  id: string;
  titulo: string;
  descripcion: string | null;
  fechaHora: Date;
  duracionMinutos: number | null;
  estado: EstadoEventoAgenda;
  agenteAsignadoId: string;
  contacto?: { nombreCompleto: string } | null;
  propiedad?: { direccionCalle: string; direccionAltura: string } | null;
}

const DURACION_DEFECTO_MIN = 60;

/**
 * Cómo se ve cada estado de Bancora en Google Calendar. Confirmado/Tentativo
 * son el `status` nativo de Google; el resultado (Realizado/No realizado) no
 * existe en Google y se muestra con color + marca en el título. Cancelado no
 * figura: cancelar en Bancora borra el evento de Google (que es exactamente
 * lo que Google llama `cancelled`). Reprogramado tampoco: su evento se borra
 * y la fila nueva crea el suyo.
 */
const PRESENTACION_EN_GOOGLE: Partial<
  Record<EstadoEventoAgenda, { estadoGoogle: 'confirmed' | 'tentative'; colorId?: string; prefijo: string }>
> = {
  [EstadoEventoAgenda.CONFIRMADO]: { estadoGoogle: 'confirmed', prefijo: '' },
  [EstadoEventoAgenda.TENTATIVO]: { estadoGoogle: 'tentative', prefijo: '' },
  [EstadoEventoAgenda.REALIZADO]: { estadoGoogle: 'confirmed', colorId: '10', prefijo: '✓ ' },
  [EstadoEventoAgenda.NO_REALIZADO]: { estadoGoogle: 'confirmed', colorId: '11', prefijo: '✗ ' },
};

/**
 * Sincronización Bancora → Google Calendar (2026-09-22; el sentido inverso
 * vive en `GoogleCalendarImportService`). Nunca revienta al caller: un problema
 * con la API de Google (usuario sin conexión, token vencido, Google caído)
 * solo se loguea, la Tarea/Evento de Agenda se crea o actualiza igual en
 * Bancora — mismo espíritu que `AuditService.record`.
 */
@Injectable()
export class GoogleCalendarSyncService {
  private readonly logger = new Logger(GoogleCalendarSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly conexiones: GoogleCalendarConexionesService,
    private readonly googleApi: GoogleCalendarApiService,
  ) {}

  async tareaCreada(tarea: TareaSync): Promise<void> {
    await this.protegido(async () => {
      if (!tarea.fechaVencimiento) return; // sin fecha, no hay qué poner en un calendario
      const accessToken = await this.conexiones.obtenerAccessTokenValido(tarea.asignadoAId);
      if (!accessToken) return;
      const googleEventId = await this.googleApi.crearEvento(accessToken, {
        titulo: tarea.titulo,
        descripcion: tarea.descripcion ?? undefined,
        fechaSolo: soloFecha(tarea.fechaVencimiento),
      });
      await this.crearMapeo(tarea.asignadoAId, OrigenGoogleCalendarEvento.TAREA, tarea.id, googleEventId);
    });
  }

  async tareaActualizada(tarea: TareaSync, asignadoAIdAnterior: string): Promise<void> {
    await this.protegido(async () => {
      if (asignadoAIdAnterior !== tarea.asignadoAId) {
        await this.eliminarMapeo(OrigenGoogleCalendarEvento.TAREA, tarea.id, asignadoAIdAnterior);
        return this.tareaCreada(tarea);
      }

      const mapeo = await this.buscarMapeo(OrigenGoogleCalendarEvento.TAREA, tarea.id);
      if (!mapeo && tarea.fechaVencimiento) return this.tareaCreada(tarea);
      if (!mapeo) return;

      if (!tarea.fechaVencimiento) {
        await this.eliminarEventoYMapeo(mapeo.usuarioId, mapeo.googleEventId, mapeo.id);
        return;
      }

      const accessToken = await this.conexiones.obtenerAccessTokenValido(mapeo.usuarioId);
      if (!accessToken) return;
      await this.googleApi.actualizarEvento(accessToken, mapeo.googleEventId, {
        titulo: tarea.titulo,
        descripcion: tarea.descripcion ?? undefined,
        fechaSolo: soloFecha(tarea.fechaVencimiento),
      });
    });
  }

  async tareaEstadoCambiado(tarea: TareaSync, estado: 'COMPLETADA' | 'CANCELADA' | 'PENDIENTE' | 'EN_PROGRESO'): Promise<void> {
    await this.protegido(async () => {
      const mapeo = await this.buscarMapeo(OrigenGoogleCalendarEvento.TAREA, tarea.id);
      if (!mapeo) return;

      if (estado === 'CANCELADA') {
        await this.eliminarEventoYMapeo(mapeo.usuarioId, mapeo.googleEventId, mapeo.id);
        return;
      }

      const accessToken = await this.conexiones.obtenerAccessTokenValido(mapeo.usuarioId);
      if (!accessToken) return;
      const prefijo = estado === 'COMPLETADA' ? '✓ ' : '';
      await this.googleApi.actualizarEvento(accessToken, mapeo.googleEventId, {
        titulo: `${prefijo}${tarea.titulo}`,
        descripcion: tarea.descripcion ?? undefined,
        fechaSolo: tarea.fechaVencimiento ? soloFecha(tarea.fechaVencimiento) : undefined,
      });
    });
  }

  async eventoAgendaCreado(evento: EventoAgendaSync): Promise<void> {
    await this.protegido(async () => {
      const accessToken = await this.conexiones.obtenerAccessTokenValido(evento.agenteAsignadoId);
      if (!accessToken) return;
      const googleEventId = await this.googleApi.crearEvento(accessToken, construirEventoAgendaInput(evento));
      await this.crearMapeo(evento.agenteAsignadoId, OrigenGoogleCalendarEvento.EVENTO_AGENDA, evento.id, googleEventId);
    });
  }

  async eventoAgendaActualizado(evento: EventoAgendaSync, agenteAsignadoIdAnterior: string): Promise<void> {
    await this.protegido(async () => {
      if (agenteAsignadoIdAnterior !== evento.agenteAsignadoId) {
        await this.eliminarMapeo(OrigenGoogleCalendarEvento.EVENTO_AGENDA, evento.id, agenteAsignadoIdAnterior);
        return this.eventoAgendaCreado(evento);
      }

      const mapeo = await this.buscarMapeo(OrigenGoogleCalendarEvento.EVENTO_AGENDA, evento.id);
      if (!mapeo) return this.eventoAgendaCreado(evento);

      const accessToken = await this.conexiones.obtenerAccessTokenValido(mapeo.usuarioId);
      if (!accessToken) return;
      await this.googleApi.actualizarEvento(accessToken, mapeo.googleEventId, construirEventoAgendaInput(evento));
    });
  }

  async eventoAgendaEstadoCambiado(evento: EventoAgendaSync, estado: EstadoCambiable): Promise<void> {
    await this.protegido(async () => {
      const mapeo = await this.buscarMapeo(OrigenGoogleCalendarEvento.EVENTO_AGENDA, evento.id);
      if (!mapeo) return;

      if (estado === EstadoEventoAgenda.CANCELADO) {
        await this.eliminarEventoYMapeo(mapeo.usuarioId, mapeo.googleEventId, mapeo.id);
        return;
      }

      const accessToken = await this.conexiones.obtenerAccessTokenValido(mapeo.usuarioId);
      if (!accessToken) return;
      await this.googleApi.actualizarEvento(accessToken, mapeo.googleEventId, construirEventoAgendaInput(evento));
    });
  }

  /** El evento viejo se cierra como REPROGRAMADO y `evento.id` ya es el de la fila nueva — se borra el mapeo/evento viejo y se crea uno nuevo, coherente con que `reprogramar` abre un hecho nuevo en la base. */
  async eventoAgendaReprogramado(eventoOriginalId: string, eventoNuevo: EventoAgendaSync): Promise<void> {
    await this.protegido(async () => {
      const mapeoViejo = await this.buscarMapeo(OrigenGoogleCalendarEvento.EVENTO_AGENDA, eventoOriginalId);
      if (mapeoViejo) await this.eliminarEventoYMapeo(mapeoViejo.usuarioId, mapeoViejo.googleEventId, mapeoViejo.id);
      await this.eventoAgendaCreado(eventoNuevo);
    });
  }

  private async crearMapeo(usuarioId: string, origenTipo: OrigenGoogleCalendarEvento, origenId: string, googleEventId: string) {
    await this.prisma.googleCalendarEvento.upsert({
      where: { origenTipo_origenId: { origenTipo, origenId } },
      create: { usuarioId, origenTipo, origenId, googleEventId },
      update: { usuarioId, googleEventId },
    });
  }

  private buscarMapeo(origenTipo: OrigenGoogleCalendarEvento, origenId: string) {
    return this.prisma.googleCalendarEvento.findUnique({ where: { origenTipo_origenId: { origenTipo, origenId } } });
  }

  private async eliminarMapeo(origenTipo: OrigenGoogleCalendarEvento, origenId: string, usuarioIdDueño: string) {
    const mapeo = await this.buscarMapeo(origenTipo, origenId);
    if (mapeo) await this.eliminarEventoYMapeo(usuarioIdDueño, mapeo.googleEventId, mapeo.id);
  }

  private async eliminarEventoYMapeo(usuarioId: string, googleEventId: string, mapeoId: string) {
    const accessToken = await this.conexiones.obtenerAccessTokenValido(usuarioId);
    if (accessToken) await this.googleApi.eliminarEvento(accessToken, googleEventId);
    await this.prisma.googleCalendarEvento.delete({ where: { id: mapeoId } });
  }

  private async protegido(fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (error) {
      this.logger.warn('No se pudo sincronizar con Google Calendar — la operación en Bancora ya se completó igual.', error);
    }
  }
}

function soloFecha(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

function construirEventoAgendaInput(evento: EventoAgendaSync): EventoGoogleCalendarInput {
  const fin = new Date(evento.fechaHora.getTime() + (evento.duracionMinutos ?? DURACION_DEFECTO_MIN) * 60_000);
  const ubicacion = evento.propiedad ? `${evento.propiedad.direccionCalle} ${evento.propiedad.direccionAltura}` : undefined;
  const descripcionConContacto = evento.contacto
    ? [evento.descripcion, `Contacto: ${evento.contacto.nombreCompleto}`].filter(Boolean).join('\n')
    : (evento.descripcion ?? undefined);
  const presentacion = PRESENTACION_EN_GOOGLE[evento.estado] ?? PRESENTACION_EN_GOOGLE.CONFIRMADO!;
  return {
    titulo: `${presentacion.prefijo}${evento.titulo}`,
    descripcion: descripcionConContacto,
    ubicacion,
    inicio: evento.fechaHora.toISOString(),
    fin: fin.toISOString(),
    estadoGoogle: presentacion.estadoGoogle,
    colorId: presentacion.colorId,
  };
}

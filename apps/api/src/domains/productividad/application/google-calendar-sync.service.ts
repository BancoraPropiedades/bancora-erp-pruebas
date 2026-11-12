import { Injectable, Logger } from '@nestjs/common';
import { EstadoEventoAgenda, EstadoTarea, OrigenGoogleCalendarEvento } from '@prisma/client';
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
  recordatorioAt: Date | null;
  asignadoAId: string;
}

/** Duración del evento de Google de una Tarea con "Recordarme" (es un recordatorio, no un bloque de trabajo). */
const DURACION_RECORDATORIO_MIN = 15;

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
 * Avisos al celular (2026-11-12, fase 2 del plan de mejoras): Google Calendar
 * los manda como notificación de la app en el teléfono, sin correos.
 * - Eventos de Agenda: 30 minutos antes.
 * - Tareas (eventos de todo el día): el día anterior a las 18:00. Google mide
 *   el aviso de un evento de todo el día desde las 00:00 de ese día y no
 *   admite avisos "el mismo día a las 9".
 * - Tareas con "Recordarme" (fase 3): evento a esa hora, aviso en el momento.
 * Lo terminado (tarea completada, evento realizado o no realizado) no avisa.
 */
export const AVISO_EVENTO_MINUTOS = 30;
export const AVISO_TAREA_MINUTOS = 6 * 60;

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
      const input = construirTareaInput(tarea, true);
      if (!input) return; // sin fecha ni recordatorio, no hay qué poner en un calendario
      const accessToken = await this.conexiones.obtenerAccessTokenValido(tarea.asignadoAId);
      if (!accessToken) return;
      const googleEventId = await this.googleApi.crearEvento(accessToken, input);
      await this.crearMapeo(tarea.asignadoAId, OrigenGoogleCalendarEvento.TAREA, tarea.id, googleEventId);
    });
  }

  async tareaActualizada(tarea: TareaSync, asignadoAIdAnterior: string): Promise<void> {
    await this.protegido(async () => {
      if (asignadoAIdAnterior !== tarea.asignadoAId) {
        await this.eliminarMapeo(OrigenGoogleCalendarEvento.TAREA, tarea.id, asignadoAIdAnterior);
        return this.tareaCreada(tarea);
      }

      const input = construirTareaInput(tarea, true);
      const mapeo = await this.buscarMapeo(OrigenGoogleCalendarEvento.TAREA, tarea.id);
      if (!mapeo && input) return this.tareaCreada(tarea);
      if (!mapeo) return;

      if (!input) {
        await this.eliminarEventoYMapeo(mapeo.usuarioId, mapeo.googleEventId, mapeo.id);
        return;
      }

      const accessToken = await this.conexiones.obtenerAccessTokenValido(mapeo.usuarioId);
      if (!accessToken) return;
      await this.googleApi.actualizarEvento(accessToken, mapeo.googleEventId, input);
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
      const input = construirTareaInput(tarea, estado !== 'COMPLETADA');
      if (!input) return;
      const prefijo = estado === 'COMPLETADA' ? '✓ ' : '';
      await this.googleApi.actualizarEvento(accessToken, mapeo.googleEventId, { ...input, titulo: `${prefijo}${tarea.titulo}` });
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

  /**
   * Trabajo pendiente de un usuario conectado (lo llama el ciclo de
   * sincronización cada 2 minutos; casi siempre no hay nada que hacer):
   * 1. Exportación inicial: al conectar Google Calendar solo se sincronizaba
   *    lo que se creaba o cambiaba después. Una vez por conexión se mandan
   *    las Tareas abiertas con vencimiento desde hoy y los Eventos vigentes
   *    futuros que todavía no estén en su calendario.
   * 2. Avisos: los eventos que Bancora creó antes del 2026-11-12 se crearon
   *    sin avisos propios; se les ponen una vez.
   */
  async procesarPendientes(usuarioId: string): Promise<void> {
    const conexion = await this.prisma.googleCalendarConexion.findUnique({ where: { usuarioId } });
    if (!conexion) return;
    if (!conexion.exportacionInicialAt) await this.exportarPendientes(usuarioId);
    await this.completarAvisos(usuarioId);
  }

  private async exportarPendientes(usuarioId: string) {
    const ahora = new Date();
    const hoy = new Date(`${ahora.toISOString().slice(0, 10)}T00:00:00Z`);
    const [tareas, eventos] = await Promise.all([
      this.prisma.tarea.findMany({
        where: {
          asignadoAId: usuarioId,
          estado: { in: [EstadoTarea.PENDIENTE, EstadoTarea.EN_PROGRESO] },
          OR: [{ fechaVencimiento: { gte: hoy } }, { recordatorioAt: { gte: ahora } }],
        },
      }),
      this.prisma.eventoAgenda.findMany({
        where: {
          agenteAsignadoId: usuarioId,
          estado: { in: [EstadoEventoAgenda.CONFIRMADO, EstadoEventoAgenda.TENTATIVO] },
          fechaHora: { gte: ahora },
        },
        include: { contacto: { select: { nombreCompleto: true } }, propiedad: { select: { direccionCalle: true, direccionAltura: true } } },
      }),
    ]);
    const yaMapeados = new Set(
      (
        await this.prisma.googleCalendarEvento.findMany({
          where: { origenId: { in: [...tareas.map((t) => t.id), ...eventos.map((e) => e.id)] } },
          select: { origenId: true },
        })
      ).map((m) => m.origenId),
    );
    for (const tarea of tareas) if (!yaMapeados.has(tarea.id)) await this.tareaCreada(tarea);
    for (const evento of eventos) if (!yaMapeados.has(evento.id)) await this.eventoAgendaCreado(evento);
    await this.prisma.googleCalendarConexion.update({ where: { usuarioId }, data: { exportacionInicialAt: new Date() } });
    this.logger.log(`Exportación inicial a Google Calendar del usuario ${usuarioId}: ${tareas.length} tareas, ${eventos.length} eventos revisados.`);
  }

  private async completarAvisos(usuarioId: string) {
    // Los eventos que el usuario creó en su Google y se importaron conservan sus propios avisos.
    const mapeos = await this.prisma.googleCalendarEvento.findMany({
      where: { usuarioId, avisosAplicados: false, importadoDeGoogle: false },
      take: 50,
    });
    if (mapeos.length === 0) return;
    const accessToken = await this.conexiones.obtenerAccessTokenValido(usuarioId);
    if (!accessToken) return;
    const ahora = new Date();
    for (const mapeo of mapeos) {
      await this.protegido(async () => {
        const recordatorios = await this.avisosVigentes(mapeo.origenTipo, mapeo.origenId, ahora);
        // Lo pasado o terminado no necesita avisos: se marca y listo.
        if (recordatorios) await this.googleApi.actualizarAvisos(accessToken, mapeo.googleEventId, recordatorios);
        await this.prisma.googleCalendarEvento.update({ where: { id: mapeo.id }, data: { avisosAplicados: true } });
      });
    }
  }

  /** Avisos que corresponden hoy a una Tarea o Evento; `null` si ya pasó o no existe. */
  private async avisosVigentes(origenTipo: OrigenGoogleCalendarEvento, origenId: string, ahora: Date): Promise<number[] | null> {
    if (origenTipo === OrigenGoogleCalendarEvento.TAREA) {
      const tarea = await this.prisma.tarea.findUnique({ where: { id: origenId } });
      if (!tarea) return null;
      const abierta = tarea.estado === EstadoTarea.PENDIENTE || tarea.estado === EstadoTarea.EN_PROGRESO;
      if (tarea.recordatorioAt) return tarea.recordatorioAt < ahora ? null : abierta ? [0] : [];
      if (!tarea.fechaVencimiento || soloFecha(tarea.fechaVencimiento) < soloFecha(ahora)) return null;
      return abierta ? [AVISO_TAREA_MINUTOS] : [];
    }
    const evento = await this.prisma.eventoAgenda.findUnique({ where: { id: origenId } });
    if (!evento || evento.fechaHora < ahora) return null;
    return avisosDeEvento(evento.estado);
  }

  private async crearMapeo(usuarioId: string, origenTipo: OrigenGoogleCalendarEvento, origenId: string, googleEventId: string) {
    await this.prisma.googleCalendarEvento.upsert({
      where: { origenTipo_origenId: { origenTipo, origenId } },
      create: { usuarioId, origenTipo, origenId, googleEventId, avisosAplicados: true },
      update: { usuarioId, googleEventId, avisosAplicados: true },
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

/**
 * Cómo se ve una Tarea en Google: con "Recordarme", un evento corto a esa
 * hora que avisa en el momento; si no, un evento de todo el día en su
 * vencimiento que avisa el día anterior. `null` si no tiene ninguna de las dos.
 */
function construirTareaInput(tarea: TareaSync, conAviso: boolean): EventoGoogleCalendarInput | null {
  const base = { titulo: tarea.titulo, descripcion: tarea.descripcion ?? undefined };
  if (tarea.recordatorioAt) {
    const fin = new Date(tarea.recordatorioAt.getTime() + DURACION_RECORDATORIO_MIN * 60_000);
    return { ...base, inicio: tarea.recordatorioAt.toISOString(), fin: fin.toISOString(), recordatorios: conAviso ? [0] : [] };
  }
  if (tarea.fechaVencimiento) {
    return { ...base, fechaSolo: soloFecha(tarea.fechaVencimiento), recordatorios: conAviso ? [AVISO_TAREA_MINUTOS] : [] };
  }
  return null;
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
    recordatorios: avisosDeEvento(evento.estado),
  };
}

function avisosDeEvento(estado: EstadoEventoAgenda): number[] {
  return estado === EstadoEventoAgenda.CONFIRMADO || estado === EstadoEventoAgenda.TENTATIVO ? [AVISO_EVENTO_MINUTOS] : [];
}

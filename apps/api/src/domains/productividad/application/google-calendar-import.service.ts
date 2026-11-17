import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { EstadoEventoAgenda, EstadoTarea, OrigenGoogleCalendarEvento, type GoogleCalendarEvento } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import {
  GoogleCalendarApiService,
  SincronizacionVencidaError,
  type EventoGoogleRemoto,
} from '@infrastructure/google-calendar/google-calendar-api.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { GoogleCalendarConexionesService } from '@domains/plataforma/application/google-calendar-conexiones.service';
import { CATALOGO_TIPOS, TIPO_EVENTO_AGENDA } from '@domains/plataforma/domain/catalogo-tipos.const';
import { esEstadoVigente } from '../domain/evento-agenda-transiciones';
import { GoogleCalendarSyncService } from './google-calendar-sync.service';
import { GoogleTasksSyncService } from './google-tasks-sync.service';

const INTERVALO_MS = 2 * 60_000;
const DIAS_ATRAS = 30;
const DIAS_ADELANTE = 180;
const DURACION_DEFECTO_MIN = 60;
/** Los eventos de todo el día no traen hora: se anclan a la medianoche de Argentina (la inmobiliaria opera en Bariloche). */
const OFFSET_ARGENTINA = '-03:00';

export interface ResultadoImportacion {
  conectado: boolean;
  creados: number;
  actualizados: number;
  cancelados: number;
  ultimaSincronizacion: Date | null;
}

/**
 * Sincronización Google Calendar → Bancora (2026-09-22) — el sentido
 * inverso de `GoogleCalendarSyncService`, juntos dan el "doble efecto".
 *
 * Polling con `updatedMin` en vez de webhooks: los webhooks de Google
 * exigen una URL pública HTTPS, que en desarrollo local no existe. Corre
 * cada 2 minutos para todas las conexiones y además a demanda cuando un
 * usuario abre la Agenda (`POST /eventos-agenda/sincronizar-google`).
 *
 * Reglas (estados alineados 1:1 con Google — ver `EstadoEventoAgenda`):
 * - Evento nuevo en Google → EventoAgenda nuevo (tipo Reunión, asignado al
 *   dueño de la conexión, `importadoDeGoogle`), CONFIRMADO o TENTATIVO
 *   según su `status`.
 * - Evento que ya existe en Bancora y sigue vigente (Confirmado/Tentativo):
 *   cambio de `status` confirmed↔tentative, de título o de duración se
 *   aplica en el lugar; cambio de fecha/hora se registra como
 *   reprogramación (fila vieja REPROGRAMADO + fila nueva), respetando la
 *   regla del dominio de no sobrescribir `fechaHora`.
 * - Evento cancelado/borrado en Google → EventoAgenda CANCELADO.
 * - Tareas: solo se reflejan cambios de título y fecha en Tareas abiertas;
 *   borrarla en Google no borra la Tarea, solo corta el vínculo.
 *
 * Nada de lo que se escribe acá vuelve a empujarse a Google (no pasa por
 * `GoogleCalendarSyncService`), así no hay ecos. Los eventos creados por
 * Bancora llevan una marca privada y nunca se importan como nuevos.
 */
@Injectable()
export class GoogleCalendarImportService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GoogleCalendarImportService.name);
  private timer: NodeJS.Timeout | null = null;
  private readonly enCurso = new Map<string, Promise<ResultadoImportacion>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly catalogos: CatalogosService,
    private readonly conexiones: GoogleCalendarConexionesService,
    private readonly googleApi: GoogleCalendarApiService,
    private readonly googleSync: GoogleCalendarSyncService,
    private readonly googleTasks: GoogleTasksSyncService,
  ) {}

  onModuleInit(): void {
    if (!this.googleApi.estaConfigurado()) return;
    this.timer = setInterval(() => void this.sincronizarTodos(), INTERVALO_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async sincronizarTodos(): Promise<void> {
    // Un Usuario desactivado (panel de Usuarios) deja de sincronizar, aunque conserve la conexión.
    const conexiones = await this.prisma.googleCalendarConexion.findMany({
      where: { usuario: { deletedAt: null } },
      select: { usuarioId: true },
    });
    for (const { usuarioId } of conexiones) {
      try {
        await this.sincronizarUsuario(usuarioId);
      } catch (error) {
        this.logger.warn(`No se pudo importar desde Google Calendar para el usuario ${usuarioId}.`, error);
      }
      try {
        await this.googleSync.procesarPendientes(usuarioId);
      } catch (error) {
        this.logger.warn(`No se pudo completar la exportación o los avisos de Google Calendar del usuario ${usuarioId}.`, error);
      }
      // Google Tasks (2026-11-17): misma vuelta, mismo usuario. No falla nunca (se loguea adentro).
      await this.googleTasks.sincronizarUsuario(usuarioId);
    }
  }

  /** Si ya hay una importación corriendo para este usuario, se reutiliza en vez de pisarse. */
  sincronizarUsuario(usuarioId: string): Promise<ResultadoImportacion> {
    const existente = this.enCurso.get(usuarioId);
    if (existente) return existente;
    const promesa = this.importar(usuarioId).finally(() => this.enCurso.delete(usuarioId));
    this.enCurso.set(usuarioId, promesa);
    return promesa;
  }

  private async importar(usuarioId: string): Promise<ResultadoImportacion> {
    const resultado: ResultadoImportacion = { conectado: false, creados: 0, actualizados: 0, cancelados: 0, ultimaSincronizacion: null };
    const conexion = await this.prisma.googleCalendarConexion.findUnique({ where: { usuarioId } });
    if (!conexion) return resultado;

    const accessToken = await this.conexiones.obtenerAccessTokenValido(usuarioId);
    if (!accessToken) return resultado;
    resultado.conectado = true;

    const inicioLectura = new Date();
    const rango = {
      timeMin: new Date(inicioLectura.getTime() - DIAS_ATRAS * 86_400_000).toISOString(),
      timeMax: new Date(inicioLectura.getTime() + DIAS_ADELANTE * 86_400_000).toISOString(),
    };

    let cambios: EventoGoogleRemoto[];
    try {
      cambios = await this.googleApi.listarCambios(accessToken, {
        ...rango,
        updatedMin: conexion.ultimaSincronizacion?.toISOString(),
      });
    } catch (error) {
      if (!(error instanceof SincronizacionVencidaError)) throw error;
      cambios = await this.googleApi.listarCambios(accessToken, rango);
    }

    const tipoReunionId = await this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_EVENTO_AGENDA, TIPO_EVENTO_AGENDA.REUNION);
    for (const remoto of cambios) {
      try {
        await this.aplicar(usuarioId, remoto, tipoReunionId, resultado);
      } catch (error) {
        this.logger.warn(`No se pudo aplicar el evento de Google ${remoto.id} — se sigue con el resto.`, error);
      }
    }

    await this.prisma.googleCalendarConexion.update({
      where: { usuarioId },
      data: { ultimaSincronizacion: inicioLectura },
    });
    resultado.ultimaSincronizacion = inicioLectura;
    if (resultado.creados + resultado.actualizados + resultado.cancelados > 0) {
      this.logger.log(
        `Google → Bancora (${usuarioId}): ${resultado.creados} nuevos, ${resultado.actualizados} actualizados, ${resultado.cancelados} cancelados.`,
      );
    }
    return resultado;
  }

  private async aplicar(usuarioId: string, remoto: EventoGoogleRemoto, tipoReunionId: string, resultado: ResultadoImportacion) {
    const mapeo = await this.prisma.googleCalendarEvento.findFirst({ where: { usuarioId, googleEventId: remoto.id } });

    if (!mapeo) {
      if (remoto.status === 'cancelled' || remoto.creadoPorBancora) return;
      if (await this.crearDesdeGoogle(usuarioId, remoto, tipoReunionId)) resultado.creados++;
      return;
    }

    if (mapeo.origenTipo === OrigenGoogleCalendarEvento.EVENTO_AGENDA) {
      await this.aplicarAEventoAgenda(usuarioId, mapeo, remoto, resultado);
    } else {
      await this.aplicarATarea(usuarioId, mapeo, remoto, resultado);
    }
  }

  private async crearDesdeGoogle(usuarioId: string, remoto: EventoGoogleRemoto, tipoReunionId: string): Promise<boolean> {
    const horario = leerHorario(remoto);
    if (!horario) return false;

    const evento = await this.prisma.eventoAgenda.create({
      data: {
        tipoEventoId: tipoReunionId,
        titulo: remoto.titulo?.trim() || '(Sin título)',
        descripcion: remoto.descripcion,
        fechaHora: horario.fechaHora,
        duracionMinutos: horario.duracionMinutos,
        estado: estadoDesdeGoogle(remoto),
        agenteAsignadoId: usuarioId,
        createdBy: usuarioId,
        updatedBy: usuarioId,
      },
    });
    await this.prisma.googleCalendarEvento.create({
      data: {
        usuarioId,
        googleEventId: remoto.id,
        origenTipo: OrigenGoogleCalendarEvento.EVENTO_AGENDA,
        origenId: evento.id,
        importadoDeGoogle: true,
      },
    });
    this.registrar(usuarioId, 'evento_agenda.importado_de_google', evento.id, {
      titulo: evento.titulo,
      fechaHora: evento.fechaHora,
      googleEventId: remoto.id,
    });
    return true;
  }

  private async aplicarAEventoAgenda(
    usuarioId: string,
    mapeo: GoogleCalendarEvento,
    remoto: EventoGoogleRemoto,
    resultado: ResultadoImportacion,
  ) {
    const evento = await this.prisma.eventoAgenda.findUnique({ where: { id: mapeo.origenId } });
    if (!evento) {
      await this.prisma.googleCalendarEvento.delete({ where: { id: mapeo.id } });
      return;
    }
    // Solo un evento vigente se sigue editando desde Google — uno ya cerrado es un hecho registrado.
    if (!esEstadoVigente(evento.estado)) return;

    if (remoto.status === 'cancelled') {
      await this.prisma.eventoAgenda.update({
        where: { id: evento.id },
        data: {
          estado: EstadoEventoAgenda.CANCELADO,
          resultadoNotas: 'Cancelado desde Google Calendar',
          updatedBy: usuarioId,
        },
      });
      await this.prisma.googleCalendarEvento.delete({ where: { id: mapeo.id } });
      this.registrar(usuarioId, 'evento_agenda.cancelado_desde_google', evento.id, { googleEventId: remoto.id });
      resultado.cancelados++;
      return;
    }

    const horario = leerHorario(remoto);
    if (!horario) return;
    const titulo = remoto.titulo?.trim() || evento.titulo;
    const duracionActual = evento.duracionMinutos ?? DURACION_DEFECTO_MIN;
    const estado = estadoDesdeGoogle(remoto);

    if (horario.fechaHora.getTime() !== evento.fechaHora.getTime()) {
      const nuevo = await this.prisma.$transaction(async (tx) => {
        await tx.eventoAgenda.update({
          where: { id: evento.id },
          data: { estado: EstadoEventoAgenda.REPROGRAMADO, updatedBy: usuarioId },
        });
        const creado = await tx.eventoAgenda.create({
          data: {
            tipoEventoId: evento.tipoEventoId,
            titulo,
            descripcion: evento.descripcion,
            fechaHora: horario.fechaHora,
            duracionMinutos: horario.duracionMinutos,
            estado,
            agenteAsignadoId: evento.agenteAsignadoId,
            contactoId: evento.contactoId,
            propiedadId: evento.propiedadId,
            contratoId: evento.contratoId,
            createdBy: usuarioId,
            updatedBy: usuarioId,
          },
        });
        // El mismo evento de Google pasa a representar la fila nueva.
        await tx.googleCalendarEvento.update({ where: { id: mapeo.id }, data: { origenId: creado.id } });
        return creado;
      });
      this.registrar(usuarioId, 'evento_agenda.reprogramado_desde_google', evento.id, {
        fechaHoraAnterior: evento.fechaHora,
        fechaHoraNueva: horario.fechaHora,
        eventoNuevoId: nuevo.id,
      });
      resultado.actualizados++;
      return;
    }

    if (titulo !== evento.titulo || horario.duracionMinutos !== duracionActual || estado !== evento.estado) {
      await this.prisma.eventoAgenda.update({
        where: { id: evento.id },
        data: { titulo, duracionMinutos: horario.duracionMinutos, estado, updatedBy: usuarioId },
      });
      this.registrar(usuarioId, 'evento_agenda.actualizado_desde_google', evento.id, {
        titulo,
        duracionMinutos: horario.duracionMinutos,
        estado,
      });
      resultado.actualizados++;
    }
  }

  private async aplicarATarea(
    usuarioId: string,
    mapeo: GoogleCalendarEvento,
    remoto: EventoGoogleRemoto,
    resultado: ResultadoImportacion,
  ) {
    const tarea = await this.prisma.tarea.findUnique({ where: { id: mapeo.origenId } });
    if (!tarea || remoto.status === 'cancelled') {
      await this.prisma.googleCalendarEvento.delete({ where: { id: mapeo.id } });
      return;
    }
    if (tarea.estado !== EstadoTarea.PENDIENTE && tarea.estado !== EstadoTarea.EN_PROGRESO) return;

    const titulo = remoto.titulo?.trim() || tarea.titulo;
    // Tarea con "Recordarme": en Google es un evento con hora; moverlo ahí mueve el recordatorio, no el vencimiento.
    if (tarea.recordatorioAt && remoto.inicio) {
      const recordatorioAt = new Date(remoto.inicio);
      if (titulo === tarea.titulo && recordatorioAt.getTime() === tarea.recordatorioAt.getTime()) return;
      await this.prisma.tarea.update({ where: { id: tarea.id }, data: { titulo, recordatorioAt, updatedBy: usuarioId } });
      this.registrar(usuarioId, 'tarea.actualizada_desde_google', tarea.id, { titulo, recordatorioAt: remoto.inicio });
      resultado.actualizados++;
      return;
    }
    const fecha = remoto.fechaInicio ?? remoto.inicio?.slice(0, 10) ?? null;
    const fechaActual = tarea.fechaVencimiento?.toISOString().slice(0, 10) ?? null;
    if (titulo === tarea.titulo && fecha === fechaActual) return;

    await this.prisma.tarea.update({
      where: { id: tarea.id },
      data: { titulo, fechaVencimiento: fecha ? new Date(`${fecha}T00:00:00Z`) : tarea.fechaVencimiento, updatedBy: usuarioId },
    });
    this.registrar(usuarioId, 'tarea.actualizada_desde_google', tarea.id, { titulo, fechaVencimiento: fecha });
    resultado.actualizados++;
  }

  private registrar(usuarioId: string, action: string, entityId: string, after: Record<string, unknown>) {
    this.audit.record({
      actorId: usuarioId,
      actorType: 'system',
      action,
      entityType: action.startsWith('tarea') ? 'Tarea' : 'EventoAgenda',
      entityId,
      after,
      occurredAt: new Date(),
    });
  }
}

/** `status` de Google → estado vigente de Bancora (`cancelled` se trata aparte, antes de llegar acá). */
function estadoDesdeGoogle(remoto: EventoGoogleRemoto): EstadoEventoAgenda {
  return remoto.status === 'tentative' ? EstadoEventoAgenda.TENTATIVO : EstadoEventoAgenda.CONFIRMADO;
}

function leerHorario(remoto: EventoGoogleRemoto): { fechaHora: Date; duracionMinutos: number } | null {
  if (remoto.inicio) {
    const inicio = new Date(remoto.inicio);
    const fin = remoto.fin ? new Date(remoto.fin) : null;
    const duracion = fin ? Math.round((fin.getTime() - inicio.getTime()) / 60_000) : DURACION_DEFECTO_MIN;
    return { fechaHora: inicio, duracionMinutos: duracion > 0 ? duracion : DURACION_DEFECTO_MIN };
  }
  if (remoto.fechaInicio) {
    const inicio = new Date(`${remoto.fechaInicio}T00:00:00${OFFSET_ARGENTINA}`);
    const fin = remoto.fechaFin ? new Date(`${remoto.fechaFin}T00:00:00${OFFSET_ARGENTINA}`) : null;
    const duracion = fin ? Math.round((fin.getTime() - inicio.getTime()) / 60_000) : 24 * 60;
    return { fechaHora: inicio, duracionMinutos: duracion };
  }
  return null;
}

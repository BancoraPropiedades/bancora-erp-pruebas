import { Injectable, Logger } from '@nestjs/common';
import { EstadoTarea, type Tarea } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { SCOPE_TASKS } from '@infrastructure/google-calendar/google-calendar-api.service';
import { GoogleTasksApiService, GoogleTasksError, type TareaGoogleRemota } from '@infrastructure/google-calendar/google-tasks-api.service';
import { GoogleCalendarConexionesService } from '@domains/plataforma/application/google-calendar-conexiones.service';
import { cambiosDesdeGoogle, NOMBRE_LISTA_GOOGLE_TASKS, tareaAGoogle, tareaNuevaDesdeGoogle } from '../domain/google-tasks';
import { GoogleCalendarSyncService } from './google-calendar-sync.service';

/** Tope de escrituras a Google por usuario y por vuelta: lo que sobre sale en la próxima (cada 2 minutos). */
const MAX_ESCRITURAS = 60;

export interface ResultadoGoogleTasks {
  activo: boolean;
  traidas: number;
  enviadas: number;
}

/**
 * Sincronización Bancora ↔ Google Tasks (2026-11-17, punto 3.6 del plan de
 * mejoras). Cada usuario con Google conectado (y el permiso de Tasks) tiene
 * una lista "Bancora" con sus Tareas abiertas; lo que tilde, cambie o cree
 * en esa lista vuelve a Bancora. Reglas en `domain/google-tasks.ts`.
 *
 * Corre en el ciclo de 2 minutos de `GoogleCalendarImportService` y, en
 * segundo plano, después de cada cambio de una Tarea en Bancora. Primero
 * trae lo de Google y después manda lo de Bancora, así un cambio hecho en
 * Google no se pisa con la versión vieja.
 */
@Injectable()
export class GoogleTasksSyncService {
  private readonly logger = new Logger(GoogleTasksSyncService.name);
  private readonly enCurso = new Map<string, Promise<ResultadoGoogleTasks>>();
  /** Si después de una vuelta llegó otro pedido, se hace una más al terminar. */
  private readonly pendiente = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly conexiones: GoogleCalendarConexionesService,
    private readonly tasksApi: GoogleTasksApiService,
    private readonly googleSync: GoogleCalendarSyncService,
  ) {}

  /** Para después de un cambio en Bancora: no espera ni falla. */
  programar(usuarioId: string): void {
    if (this.enCurso.has(usuarioId)) {
      this.pendiente.add(usuarioId);
      return;
    }
    void this.sincronizarUsuario(usuarioId).catch(() => undefined);
  }

  sincronizarUsuario(usuarioId: string): Promise<ResultadoGoogleTasks> {
    const existente = this.enCurso.get(usuarioId);
    if (existente) return existente;
    const promesa = this.sincronizar(usuarioId)
      .catch((error: unknown) => {
        this.logger.warn(`No se pudo sincronizar Google Tasks del usuario ${usuarioId}: ${error instanceof Error ? error.message : String(error)}`);
        return { activo: true, traidas: 0, enviadas: 0 };
      })
      .finally(() => {
        this.enCurso.delete(usuarioId);
        if (this.pendiente.delete(usuarioId)) this.programar(usuarioId);
      });
    this.enCurso.set(usuarioId, promesa);
    return promesa;
  }

  private async sincronizar(usuarioId: string): Promise<ResultadoGoogleTasks> {
    const resultado: ResultadoGoogleTasks = { activo: false, traidas: 0, enviadas: 0 };
    const conexion = await this.prisma.googleCalendarConexion.findUnique({ where: { usuarioId } });
    // Las conexiones hechas antes del 2026-11-17 no tienen el permiso: hasta reconectar, nada.
    if (!conexion || !conexion.scope.includes(SCOPE_TASKS)) return resultado;
    const accessToken = await this.conexiones.obtenerAccessTokenValido(usuarioId);
    if (!accessToken) return resultado;
    resultado.activo = true;

    let listaId = conexion.tasksListaId;
    if (!listaId) {
      listaId = await this.tasksApi.obtenerOCrearLista(accessToken, NOMBRE_LISTA_GOOGLE_TASKS);
      await this.prisma.googleCalendarConexion.update({ where: { usuarioId }, data: { tasksListaId: listaId, tasksUltimaSincronizacion: null } });
    }

    try {
      const inicioLectura = new Date();
      const desde = conexion.tasksListaId ? conexion.tasksUltimaSincronizacion?.toISOString() : undefined;
      const remotas = await this.tasksApi.listarCambios(accessToken, listaId, desde);
      for (const remota of remotas) {
        try {
          if (await this.traer(usuarioId, remota)) resultado.traidas++;
        } catch (error) {
          this.logger.warn(`No se pudo traer la tarea ${remota.id} de Google Tasks: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      await this.prisma.googleCalendarConexion.update({ where: { usuarioId }, data: { tasksUltimaSincronizacion: inicioLectura } });
      resultado.enviadas = await this.enviar(usuarioId, accessToken, listaId);
    } catch (error) {
      // El usuario borró la lista "Bancora" a mano: se olvidan los vínculos y en la próxima vuelta se crea de nuevo con todo.
      if (error instanceof GoogleTasksError && error.status === 404) {
        await this.prisma.$transaction([
          this.prisma.googleTaskVinculo.deleteMany({ where: { usuarioId } }),
          this.prisma.googleCalendarConexion.update({ where: { usuarioId }, data: { tasksListaId: null, tasksUltimaSincronizacion: null } }),
        ]);
        this.logger.log(`La lista de Google Tasks del usuario ${usuarioId} ya no existe: se va a recrear.`);
        return resultado;
      }
      throw error;
    }
    if (resultado.traidas || resultado.enviadas) {
      this.logger.log(`Google Tasks del usuario ${usuarioId}: ${resultado.traidas} traídas, ${resultado.enviadas} enviadas.`);
    }
    return resultado;
  }

  /** Aplica en Bancora una tarea que cambió en Google. Devuelve `true` si cambió algo. */
  private async traer(usuarioId: string, remota: TareaGoogleRemota): Promise<boolean> {
    const vinculo = await this.prisma.googleTaskVinculo.findUnique({ where: { usuarioId_googleTaskId: { usuarioId, googleTaskId: remota.id } } });

    if (!vinculo) {
      const nueva = tareaNuevaDesdeGoogle(remota);
      if (!nueva) return false;
      const tarea = await this.prisma.tarea.create({
        data: { ...nueva, asignadoAId: usuarioId, createdBy: usuarioId, updatedBy: usuarioId },
      });
      await this.prisma.googleTaskVinculo.create({
        data: { usuarioId, tareaId: tarea.id, googleTaskId: remota.id, googleActualizado: remota.actualizado, sincronizadoAt: new Date() },
      });
      this.audit.record({
        actorId: usuarioId,
        actorType: 'user',
        action: 'tarea.creada',
        entityType: 'Tarea',
        entityId: tarea.id,
        after: { titulo: tarea.titulo, asignadoAId: usuarioId, origen: 'google_tasks' },
        occurredAt: new Date(),
      });
      await this.googleSync.tareaCreada(tarea);
      return true;
    }

    // Lo que Bancora mismo escribió vuelve con el mismo `updated`: no es un cambio.
    if (vinculo.googleActualizado === remota.actualizado) return false;

    if (remota.borrada) {
      // La Tarea sigue en Bancora; el vínculo queda marcado para no volver a mandarla.
      await this.prisma.googleTaskVinculo.update({ where: { id: vinculo.id }, data: { borradaEnGoogle: true, googleActualizado: remota.actualizado } });
      return false;
    }
    if (vinculo.borradaEnGoogle) return false;

    const tarea = await this.prisma.tarea.findUnique({ where: { id: vinculo.tareaId } });
    // La Tarea ya no es de este usuario o se borró: el paso de envío se encarga de sacarla de Google.
    if (!tarea || tarea.asignadoAId !== usuarioId) return false;

    const cambios = cambiosDesdeGoogle(tarea, remota);
    if (!cambios) {
      await this.prisma.googleTaskVinculo.update({ where: { id: vinculo.id }, data: { googleActualizado: remota.actualizado, sincronizadoAt: new Date() } });
      return false;
    }

    const { corregirEnGoogle, ...datos } = cambios;
    let actualizada: Tarea = tarea;
    if (Object.keys(datos).length > 0) {
      actualizada = await this.prisma.tarea.update({
        where: { id: tarea.id },
        data: {
          ...datos,
          completadaAt: datos.estado === EstadoTarea.COMPLETADA ? new Date() : undefined,
          updatedBy: usuarioId,
        },
      });
      this.audit.record({
        actorId: usuarioId,
        actorType: 'user',
        action: datos.estado ? 'tarea.estado_cambiado' : 'tarea.actualizada',
        entityType: 'Tarea',
        entityId: tarea.id,
        before: { titulo: tarea.titulo, estado: tarea.estado, fechaVencimiento: tarea.fechaVencimiento },
        after: { ...datos, origen: 'google_tasks' },
        occurredAt: new Date(),
      });
      // Google Calendar también tiene que enterarse (el título, la fecha o el ✓).
      if (datos.estado) await this.googleSync.tareaEstadoCambiado(actualizada, 'COMPLETADA');
      else await this.googleSync.tareaActualizada(actualizada, usuarioId);
    }
    await this.prisma.googleTaskVinculo.update({
      where: { id: vinculo.id },
      // `sincronizadoAt` en 0 fuerza a reenviar la Tarea en el paso siguiente.
      data: { googleActualizado: remota.actualizado, sincronizadoAt: corregirEnGoogle ? new Date(0) : new Date() },
    });
    return Object.keys(datos).length > 0;
  }

  /** Manda a Google lo que cambió en Bancora. Devuelve cuántas escrituras hizo. */
  private async enviar(usuarioId: string, accessToken: string, listaId: string): Promise<number> {
    const vinculos = await this.prisma.googleTaskVinculo.findMany({ where: { usuarioId } });
    const vinculoPorTarea = new Map(vinculos.map((v) => [v.tareaId, v]));
    const tareas = await this.prisma.tarea.findMany({
      where: {
        asignadoAId: usuarioId,
        archivadaAt: null,
        OR: [
          { estado: { in: [EstadoTarea.PENDIENTE, EstadoTarea.EN_PROGRESO] } },
          // Las completadas solo si ya estaban en Google (para tildarlas allá).
          { estado: EstadoTarea.COMPLETADA, id: { in: vinculos.map((v) => v.tareaId) } },
        ],
      },
      orderBy: { createdAt: 'asc' },
    });
    const vigentes = new Set(tareas.map((t) => t.id));
    let escrituras = 0;

    // Canceladas, archivadas, borradas o reasignadas: afuera de esta lista.
    for (const vinculo of vinculos) {
      if (vigentes.has(vinculo.tareaId) || escrituras >= MAX_ESCRITURAS) continue;
      if (!vinculo.borradaEnGoogle) await this.tasksApi.eliminar(accessToken, listaId, vinculo.googleTaskId);
      await this.prisma.googleTaskVinculo.delete({ where: { id: vinculo.id } });
      escrituras++;
    }

    for (const tarea of tareas) {
      if (escrituras >= MAX_ESCRITURAS) break;
      const vinculo = vinculoPorTarea.get(tarea.id);
      if (vinculo && (vinculo.borradaEnGoogle || tarea.updatedAt <= vinculo.sincronizadoAt)) continue;
      if (!vinculo) await this.quitarDeAnterior(tarea.id, usuarioId);
      const enviada = vinculo
        ? await this.tasksApi.actualizar(accessToken, listaId, vinculo.googleTaskId, tareaAGoogle(tarea)).catch(async (error: unknown) => {
            // La borraron en Google mientras tanto: se vuelve a crear.
            if (error instanceof GoogleTasksError && error.status === 404) {
              await this.prisma.googleTaskVinculo.delete({ where: { id: vinculo.id } });
              return this.tasksApi.crear(accessToken, listaId, tareaAGoogle(tarea));
            }
            throw error;
          })
        : await this.tasksApi.crear(accessToken, listaId, tareaAGoogle(tarea));
      await this.prisma.googleTaskVinculo.upsert({
        where: { tareaId: tarea.id },
        create: { usuarioId, tareaId: tarea.id, googleTaskId: enviada.id, googleActualizado: enviada.actualizado, sincronizadoAt: new Date() },
        update: { usuarioId, googleTaskId: enviada.id, googleActualizado: enviada.actualizado, sincronizadoAt: new Date() },
      });
      escrituras++;
    }
    return escrituras;
  }

  /** Una Tarea reasignada puede seguir en el Google Tasks del responsable anterior si su vuelta todavía no pasó: se saca de ahí antes. */
  private async quitarDeAnterior(tareaId: string, usuarioId: string): Promise<void> {
    const anterior = await this.prisma.googleTaskVinculo.findUnique({ where: { tareaId } });
    if (!anterior || anterior.usuarioId === usuarioId) return;
    const conexion = await this.prisma.googleCalendarConexion.findUnique({ where: { usuarioId: anterior.usuarioId } });
    const token = conexion?.tasksListaId ? await this.conexiones.obtenerAccessTokenValido(anterior.usuarioId) : null;
    if (token && conexion?.tasksListaId) {
      await this.tasksApi.eliminar(token, conexion.tasksListaId, anterior.googleTaskId).catch(() => undefined);
    }
    await this.prisma.googleTaskVinculo.delete({ where: { id: anterior.id } });
  }
}

import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoTarea } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { TransicionTareaInvalidaError, validarTransicionTarea } from '../domain/tarea-transiciones';
import {
  esTareaPropia,
  PermisoTareaDenegadoError,
  validarPermisoCambioEstadoTarea,
  validarPermisoCrearTarea,
  validarPermisoEditarTarea,
  validarPermisoEtiquetarTarea,
  validarArchivarTarea,
  TareaNoArchivableError,
  esAdministrador,
} from '../domain/tarea-permisos';
import { diaArgentina, resumirTareas } from '../domain/resumen-tareas';
import { EtiquetasTareaService } from './etiquetas-tarea.service';
import { GoogleCalendarSyncService } from './google-calendar-sync.service';
import { GoogleTasksSyncService } from './google-tasks-sync.service';
import type { CrearTareaDto } from '../infrastructure/dto/crear-tarea.dto';
import type { ActualizarTareaDto } from '../infrastructure/dto/actualizar-tarea.dto';
import type { CambiarEstadoTareaDto } from '../infrastructure/dto/cambiar-estado-tarea.dto';

// `asignadoA` usa `select` explícito, no `include: true` — Usuario tiene
// `passwordHash` (feat/auth-mvp) y este objeto viaja tal cual en la
// respuesta de la API; nunca alcanza al cliente un campo que no se listó acá.
const INCLUDE_TAREA = {
  asignadoA: { select: { id: true, nombreCompleto: true, email: true, rolAcceso: true } },
  contacto: true,
  propiedad: true,
  contrato: true,
  // Las etiquetas archivadas conservan el vínculo pero no se muestran.
  etiquetas: {
    where: { etiqueta: { archivadaAt: null } },
    select: { etiqueta: { select: { id: true, nombre: true, color: true, descripcion: true } } },
    orderBy: { etiqueta: { nombre: 'asc' } },
  },
} as const;

/**
 * Caso de uso: Tarea — to-do interno del equipo (2026-09-22, pedido directo
 * del cliente, sin spec previa de docs/). Toda mutación queda en
 * `Auditoria`, mismo criterio que Lead: no hay tabla de historial de
 * estado dedicada.
 */
@Injectable()
export class TareasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly googleSync: GoogleCalendarSyncService,
    private readonly etiquetas: EtiquetasTareaService,
    private readonly googleTasks: GoogleTasksSyncService,
  ) {}

  async crear(dto: CrearTareaDto, actor: { id: string; roles: string[] }) {
    const actorId = actor.id;
    permitido(() => validarPermisoCrearTarea(actor, dto.asignadoAId));
    await this.etiquetas.validarActivas(dto.etiquetaIds ?? []);
    const tarea = await this.prisma.tarea.create({
      data: {
        titulo: dto.titulo,
        descripcion: dto.descripcion,
        prioridad: dto.prioridad,
        asignadoAId: dto.asignadoAId,
        fechaVencimiento: dto.fechaVencimiento ? new Date(dto.fechaVencimiento) : undefined,
        recordatorioAt: dto.recordatorioAt ? new Date(dto.recordatorioAt) : undefined,
        contactoId: dto.contactoId,
        propiedadId: dto.propiedadId,
        contratoId: dto.contratoId,
        etiquetas: dto.etiquetaIds?.length
          ? { create: dto.etiquetaIds.map((etiquetaId) => ({ etiquetaId, createdBy: actorId })) }
          : undefined,
        createdBy: actorId,
        updatedBy: actorId,
      },
      include: INCLUDE_TAREA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'tarea.creada',
      entityType: 'Tarea',
      entityId: tarea.id,
      after: { titulo: dto.titulo, asignadoAId: dto.asignadoAId, etiquetaIds: dto.etiquetaIds },
      occurredAt: new Date(),
    });
    await this.googleSync.tareaCreada(tarea);
    this.googleTasks.programar(tarea.asignadoAId);
    return tarea;
  }

  listar(
    filtros: {
      asignadoAId?: string;
      estado?: EstadoTarea;
      contactoId?: string;
      propiedadId?: string;
      contratoId?: string;
      /** Tareas con al menos una de estas etiquetas. */
      etiquetaIds?: string[];
      /** `true`: solo las archivadas; por defecto se excluyen. */
      archivadas?: boolean;
    } = {},
  ) {
    return this.prisma.tarea.findMany({
      where: {
        archivadaAt: filtros.archivadas ? { not: null } : null,
        asignadoAId: filtros.asignadoAId,
        estado: filtros.estado,
        contactoId: filtros.contactoId,
        propiedadId: filtros.propiedadId,
        contratoId: filtros.contratoId,
        etiquetas: filtros.etiquetaIds?.length
          ? { some: { etiquetaId: { in: filtros.etiquetaIds }, etiqueta: { archivadaAt: null } } }
          : undefined,
      },
      include: INCLUDE_TAREA,
      orderBy: [{ fechaVencimiento: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async obtener(id: string) {
    const tarea = await this.prisma.tarea.findUnique({ where: { id }, include: INCLUDE_TAREA });
    if (!tarea) throw new NotFoundException(`Tarea ${id} no existe.`);
    return tarea;
  }

  async actualizar(id: string, dto: ActualizarTareaDto, actor: { id: string; roles: string[] }) {
    const actorId = actor.id;
    const anterior = await this.obtener(id);
    permitido(() => validarPermisoEditarTarea(actor, anterior, dto.asignadoAId));
    if (dto.etiquetaIds) {
      await this.etiquetas.validarActivas(dto.etiquetaIds);
      await this.reemplazarEtiquetas(id, dto.etiquetaIds, actorId);
    }
    const tarea = await this.prisma.tarea.update({
      where: { id },
      data: {
        titulo: dto.titulo,
        descripcion: dto.descripcion,
        prioridad: dto.prioridad,
        asignadoAId: dto.asignadoAId,
        fechaVencimiento:
          dto.fechaVencimiento === null
            ? null
            : dto.fechaVencimiento
              ? new Date(dto.fechaVencimiento)
              : undefined,
        recordatorioAt:
          dto.recordatorioAt === null ? null : dto.recordatorioAt ? new Date(dto.recordatorioAt) : undefined,
        contactoId: dto.contactoId,
        propiedadId: dto.propiedadId,
        contratoId: dto.contratoId,
        updatedBy: actorId,
      },
      include: INCLUDE_TAREA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'tarea.actualizada',
      entityType: 'Tarea',
      entityId: id,
      after: { ...dto },
      occurredAt: new Date(),
    });
    await this.googleSync.tareaActualizada(tarea, anterior.asignadoAId);
    this.googleTasks.programar(tarea.asignadoAId);
    if (anterior.asignadoAId !== tarea.asignadoAId) this.googleTasks.programar(anterior.asignadoAId);
    return tarea;
  }

  /** Cualquier usuario sobre sus Tareas; el administrador sobre todas. */
  async asignarEtiquetas(id: string, etiquetaIds: string[], actor: { id: string; roles: string[] }) {
    const tarea = await this.obtener(id);
    try {
      validarPermisoEtiquetarTarea({ roles: actor.roles, esAsignado: tarea.asignadoAId === actor.id });
    } catch (error) {
      if (error instanceof PermisoTareaDenegadoError) throw new ForbiddenException(error.message);
      throw error;
    }
    await this.etiquetas.validarActivas(etiquetaIds);
    await this.reemplazarEtiquetas(id, etiquetaIds, actor.id);
    this.audit.record({
      actorId: actor.id,
      actorType: 'user',
      action: 'tarea.etiquetas_cambiadas',
      entityType: 'Tarea',
      entityId: id,
      before: { etiquetaIds: tarea.etiquetas.map((e) => e.etiqueta.id) },
      after: { etiquetaIds },
      occurredAt: new Date(),
    });
    return this.obtener(id);
  }

  /** Archiva una Tarea terminada: sale de la lista, sigue en el resumen. Desarchivar la devuelve. */
  async archivar(id: string, archivar: boolean, actor: { id: string; roles: string[] }) {
    const tarea = await this.obtener(id);
    try {
      validarArchivarTarea({ roles: actor.roles, esAsignado: tarea.asignadoAId === actor.id }, tarea.estado);
    } catch (error) {
      if (error instanceof TareaNoArchivableError) throw new BadRequestException(error.message);
      if (error instanceof PermisoTareaDenegadoError) throw new ForbiddenException(error.message);
      throw error;
    }
    const actualizada = await this.prisma.tarea.update({
      where: { id },
      data: archivar ? { archivadaAt: new Date(), archivadaPor: actor.id } : { archivadaAt: null, archivadaPor: null },
      include: INCLUDE_TAREA,
    });
    this.audit.record({
      actorId: actor.id,
      actorType: 'user',
      action: archivar ? 'tarea.archivada' : 'tarea.desarchivada',
      entityType: 'Tarea',
      entityId: id,
      occurredAt: new Date(),
    });
    this.googleTasks.programar(actualizada.asignadoAId);
    return actualizada;
  }

  /**
   * Archiva de una vez todas las terminadas: las propias, o (administrador)
   * las de una persona o de todo el equipo.
   */
  async archivarTerminadas(asignadoAId: string | undefined, actor: { id: string; roles: string[] }) {
    const de = esAdministrador(actor.roles) ? asignadoAId : actor.id;
    const { count } = await this.prisma.tarea.updateMany({
      where: {
        asignadoAId: de,
        archivadaAt: null,
        estado: { in: [EstadoTarea.COMPLETADA, EstadoTarea.CANCELADA] },
      },
      data: { archivadaAt: new Date(), archivadaPor: actor.id },
    });
    this.audit.record({
      actorId: actor.id,
      actorType: 'user',
      action: 'tarea.archivadas_en_lote',
      entityType: 'Tarea',
      entityId: actor.id,
      after: { asignadoAId: de ?? 'todos', cantidad: count },
      occurredAt: new Date(),
    });
    return { archivadas: count };
  }

  /**
   * Resumen por responsable de un período (por defecto, el mes en curso).
   * El administrador ve a todo el equipo; el resto, solo su fila.
   * Cuenta también las Tareas archivadas.
   */
  async resumen(rango: { desde?: string; hasta?: string }, actor: { id: string; roles: string[] }) {
    const hoy = diaArgentina(new Date());
    const desdeDia = rango.desde ?? `${hoy.slice(0, 7)}-01`;
    const hastaDia = rango.hasta ?? hoy;
    if (hastaDia < desdeDia) throw new BadRequestException('La fecha "hasta" no puede ser anterior a "desde".');
    const periodo = { desde: inicioDelDiaArgentina(desdeDia), hasta: new Date(inicioDelDiaArgentina(hastaDia).getTime() + 24 * 3600_000) };
    const soloYo = esAdministrador(actor.roles) ? undefined : actor.id;

    const [tareas, canceladas, usuarios] = await Promise.all([
      this.prisma.tarea.findMany({
        where: {
          asignadoAId: soloYo,
          OR: [
            { estado: { in: [EstadoTarea.PENDIENTE, EstadoTarea.EN_PROGRESO] } },
            { createdAt: { gte: periodo.desde, lt: periodo.hasta } },
            { completadaAt: { gte: periodo.desde, lt: periodo.hasta } },
          ],
        },
        select: { asignadoAId: true, estado: true, createdAt: true, fechaVencimiento: true, completadaAt: true },
      }),
      // La cancelación no guarda fecha propia: se toma la última modificación de las canceladas.
      this.prisma.tarea.groupBy({
        by: ['asignadoAId'],
        where: { asignadoAId: soloYo, estado: EstadoTarea.CANCELADA, updatedAt: { gte: periodo.desde, lt: periodo.hasta } },
        _count: { _all: true },
      }),
      this.prisma.usuario.findMany({
        where: soloYo ? { id: soloYo } : { deletedAt: null },
        select: { id: true, nombreCompleto: true },
        orderBy: { nombreCompleto: 'asc' },
      }),
    ]);
    const filas = resumirTareas(
      tareas,
      periodo,
      hoy,
      new Map(canceladas.map((c) => [c.asignadoAId, c._count._all])),
    );
    const porId = new Map(filas.map((f) => [f.usuarioId, f]));
    const vacia = (usuarioId: string) => ({ usuarioId, abiertas: 0, vencidas: 0, creadas: 0, completadas: 0, aTiempo: 0, conAtraso: 0, canceladasEnPeriodo: 0 });
    return {
      desde: desdeDia,
      hasta: hastaDia,
      responsables: usuarios.map((u) => ({ ...(porId.get(u.id) ?? vacia(u.id)), nombreCompleto: u.nombreCompleto })),
    };
  }

  /** Reemplaza solo las etiquetas activas: los vínculos con archivadas se conservan. */
  private async reemplazarEtiquetas(tareaId: string, etiquetaIds: string[], actorId: string) {
    await this.prisma.$transaction([
      this.prisma.tareaEtiqueta.deleteMany({ where: { tareaId, etiqueta: { archivadaAt: null } } }),
      this.prisma.tareaEtiqueta.createMany({
        data: etiquetaIds.map((etiquetaId) => ({ tareaId, etiquetaId, createdBy: actorId })),
        skipDuplicates: true,
      }),
    ]);
  }

  async cambiarEstado(id: string, dto: CambiarEstadoTareaDto, actor: { id: string; roles: string[] }) {
    const actorId = actor.id;
    const tarea = await this.obtener(id);
    try {
      validarPermisoCambioEstadoTarea({
        roles: actor.roles,
        esAsignado: tarea.asignadoAId === actor.id,
        esPropia: esTareaPropia(tarea, actor.id),
        hacia: dto.estado,
      });
    } catch (error) {
      if (error instanceof PermisoTareaDenegadoError) throw new ForbiddenException(error.message);
      throw error;
    }
    try {
      validarTransicionTarea(tarea.estado, dto.estado);
    } catch (error) {
      if (error instanceof TransicionTareaInvalidaError)
        throw new BadRequestException(error.message);
      throw error;
    }

    const actualizada = await this.prisma.tarea.update({
      where: { id },
      data: {
        estado: dto.estado,
        // COMPLETADA y CANCELADA son terminales (sin transición de salida) —
        // una vez completada, `completadaAt` no vuelve a tocarse.
        completadaAt: dto.estado === EstadoTarea.COMPLETADA ? new Date() : undefined,
        updatedBy: actorId,
      },
      include: INCLUDE_TAREA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'tarea.estado_cambiado',
      entityType: 'Tarea',
      entityId: id,
      before: { estado: tarea.estado },
      after: { estado: dto.estado },
      occurredAt: new Date(),
    });
    await this.googleSync.tareaEstadoCambiado(actualizada, dto.estado);
    this.googleTasks.programar(actualizada.asignadoAId);
    return actualizada;
  }
}

/** Fecha (YYYY-MM-DD) → instante de las 00:00 en Argentina. */
function inicioDelDiaArgentina(dia: string): Date {
  return new Date(`${dia}T03:00:00Z`);
}

/** Traduce una regla de permisos de dominio a un 403 legible. */
function permitido(validar: () => void): void {
  try {
    validar();
  } catch (error) {
    if (error instanceof PermisoTareaDenegadoError) throw new ForbiddenException(error.message);
    throw error;
  }
}

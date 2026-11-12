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
} from '../domain/tarea-permisos';
import { EtiquetasTareaService } from './etiquetas-tarea.service';
import { GoogleCalendarSyncService } from './google-calendar-sync.service';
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
    } = {},
  ) {
    return this.prisma.tarea.findMany({
      where: {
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
    return actualizada;
  }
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

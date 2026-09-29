import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoTarea } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { TransicionTareaInvalidaError, validarTransicionTarea } from '../domain/tarea-transiciones';
import { PermisoTareaDenegadoError, validarPermisoCambioEstadoTarea } from '../domain/tarea-permisos';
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
  ) {}

  async crear(dto: CrearTareaDto, actorId: string) {
    const tarea = await this.prisma.tarea.create({
      data: {
        titulo: dto.titulo,
        descripcion: dto.descripcion,
        prioridad: dto.prioridad,
        asignadoAId: dto.asignadoAId,
        fechaVencimiento: dto.fechaVencimiento ? new Date(dto.fechaVencimiento) : undefined,
        contactoId: dto.contactoId,
        propiedadId: dto.propiedadId,
        contratoId: dto.contratoId,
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
      after: { titulo: dto.titulo, asignadoAId: dto.asignadoAId },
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
    } = {},
  ) {
    return this.prisma.tarea.findMany({
      where: {
        asignadoAId: filtros.asignadoAId,
        estado: filtros.estado,
        contactoId: filtros.contactoId,
        propiedadId: filtros.propiedadId,
        contratoId: filtros.contratoId,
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

  async actualizar(id: string, dto: ActualizarTareaDto, actorId: string) {
    const anterior = await this.obtener(id);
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

  async cambiarEstado(id: string, dto: CambiarEstadoTareaDto, actor: { id: string; roles: string[] }) {
    const actorId = actor.id;
    const tarea = await this.obtener(id);
    try {
      validarPermisoCambioEstadoTarea({
        roles: actor.roles,
        esAsignado: tarea.asignadoAId === actor.id,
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

import { EstadoTarea } from '@prisma/client';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';

/**
 * Política de permisos de Tarea. 2026-09-24 (decisión del usuario): solo un
 * administrador crea, edita, reasigna o cancela Tareas; el resto avanza el
 * estado de las que tiene asignadas. 2026-11-12 (fase 3 del plan de
 * mejoras): además, cada usuario crea Tareas **para sí mismo** y sobre esas
 * ("propias": las creó él y están asignadas a él) tiene control total —
 * editar, cancelar —, sin poder pasárselas a otro. Las que le asignó el
 * administrador siguen como antes: solo avanza su estado.
 */
const ESTADOS_PERMITIDOS_AL_ASIGNADO: EstadoTarea[] = [
  EstadoTarea.PENDIENTE,
  EstadoTarea.EN_PROGRESO,
  EstadoTarea.COMPLETADA,
];

export class PermisoTareaDenegadoError extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'PermisoTareaDenegadoError';
  }
}

export function esAdministrador(roles: string[]): boolean {
  return roles.includes(AccessRole.ADMINISTRADOR);
}

/** La creó el usuario y está asignada a él. */
export function esTareaPropia(tarea: { createdBy: string | null; asignadoAId: string }, usuarioId: string): boolean {
  return tarea.createdBy === usuarioId && tarea.asignadoAId === usuarioId;
}

export function validarPermisoCrearTarea(actor: { roles: string[]; id: string }, asignadoAId: string): void {
  if (esAdministrador(actor.roles)) return;
  if (asignadoAId !== actor.id) {
    throw new PermisoTareaDenegadoError('Podés crear Tareas para vos; asignarle una a otra persona es del administrador.');
  }
}

export function validarPermisoEditarTarea(
  actor: { roles: string[]; id: string },
  tarea: { createdBy: string | null; asignadoAId: string },
  nuevoAsignadoId: string | undefined,
): void {
  if (esAdministrador(actor.roles)) return;
  if (!esTareaPropia(tarea, actor.id)) {
    throw new PermisoTareaDenegadoError('Solo podés editar las Tareas que creaste para vos.');
  }
  if (nuevoAsignadoId !== undefined && nuevoAsignadoId !== actor.id) {
    throw new PermisoTareaDenegadoError('Asignarle una Tarea a otra persona es del administrador.');
  }
}

export function validarPermisoCambioEstadoTarea(actor: {
  roles: string[];
  esAsignado: boolean;
  /** Creada por el mismo usuario para sí: también puede cancelarla. */
  esPropia?: boolean;
  hacia: EstadoTarea;
}): void {
  if (esAdministrador(actor.roles)) return;
  if (!actor.esAsignado) {
    throw new PermisoTareaDenegadoError(
      'Solo podés cambiar el estado de las Tareas asignadas a vos.',
    );
  }
  if (!actor.esPropia && !ESTADOS_PERMITIDOS_AL_ASIGNADO.includes(actor.hacia)) {
    throw new PermisoTareaDenegadoError('Solo un administrador puede cancelar una Tarea que te asignaron.');
  }
}

/**
 * Etiquetas (2026-10-07, decisión del usuario): el catálogo lo gestiona solo
 * el administrador, pero cualquier usuario puede poner o sacar etiquetas en
 * las Tareas asignadas a él, para organizarse por categoría.
 */
export function validarPermisoEtiquetarTarea(actor: { roles: string[]; esAsignado: boolean }): void {
  if (esAdministrador(actor.roles)) return;
  if (!actor.esAsignado) {
    throw new PermisoTareaDenegadoError('Solo podés etiquetar las Tareas asignadas a vos.');
  }
}

/**
 * Archivar (2026-11-12): solo Tareas terminadas (completadas o canceladas);
 * el administrador cualquiera, cada usuario las asignadas a él.
 */
export function validarArchivarTarea(actor: { roles: string[]; esAsignado: boolean }, estado: EstadoTarea): void {
  if (estado !== EstadoTarea.COMPLETADA && estado !== EstadoTarea.CANCELADA) {
    throw new TareaNoArchivableError('Solo se archivan Tareas completadas o canceladas.');
  }
  if (esAdministrador(actor.roles)) return;
  if (!actor.esAsignado) throw new PermisoTareaDenegadoError('Solo podés archivar las Tareas asignadas a vos.');
}

export class TareaNoArchivableError extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'TareaNoArchivableError';
  }
}

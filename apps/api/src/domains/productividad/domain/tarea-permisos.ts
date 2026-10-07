import { EstadoTarea } from '@prisma/client';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';

/**
 * Política de permisos de Tarea (decisión del usuario, 2026-09-24): solo
 * un administrador crea, edita, reasigna o cancela Tareas. El resto
 * (agentes, administración contable) únicamente avanza el estado de las
 * Tareas que tiene asignadas — iniciar, completar o volver a pendiente —
 * para que el administrador vea el progreso real del equipo.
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

export function validarPermisoCambioEstadoTarea(actor: {
  roles: string[];
  esAsignado: boolean;
  hacia: EstadoTarea;
}): void {
  if (esAdministrador(actor.roles)) return;
  if (!actor.esAsignado) {
    throw new PermisoTareaDenegadoError(
      'Solo podés cambiar el estado de las Tareas asignadas a vos.',
    );
  }
  if (!ESTADOS_PERMITIDOS_AL_ASIGNADO.includes(actor.hacia)) {
    throw new PermisoTareaDenegadoError('Solo un administrador puede cancelar una Tarea.');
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

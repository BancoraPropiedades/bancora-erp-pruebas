import { EstadoTarea } from '@prisma/client';

/**
 * Transiciones válidas de Tarea (mismo criterio que
 * `comercial/domain/lead-transiciones.ts`: qué transición es válida es una
 * regla de Aplicación, no de la base de datos). `estado_tarea` es un enum
 * de Prisma, no un Catálogo — conjunto fijo y estructural (2026-09-22, sin
 * necesidad de curación de negocio abierta).
 */
const TRANSICIONES_VALIDAS: Record<EstadoTarea, EstadoTarea[]> = {
  // PENDIENTE -> COMPLETADA directo (2026-09-24): una tarea simple no
  // necesita pasar por EN_PROGRESO para cerrarse.
  [EstadoTarea.PENDIENTE]: [EstadoTarea.EN_PROGRESO, EstadoTarea.COMPLETADA, EstadoTarea.CANCELADA],
  [EstadoTarea.EN_PROGRESO]: [EstadoTarea.PENDIENTE, EstadoTarea.COMPLETADA, EstadoTarea.CANCELADA],
  [EstadoTarea.COMPLETADA]: [],
  [EstadoTarea.CANCELADA]: [],
};

const ESTADOS_CERRADOS: EstadoTarea[] = [EstadoTarea.COMPLETADA, EstadoTarea.CANCELADA];

export class TransicionTareaInvalidaError extends Error {
  constructor(desde: string, hacia: string) {
    super(`No se puede pasar una Tarea de "${desde}" a "${hacia}".`);
    this.name = 'TransicionTareaInvalidaError';
  }
}

/** Lanza si la transición no es válida — no impide nada por sí sola, la Aplicación decide qué hacer con el error. */
export function validarTransicionTarea(desde: EstadoTarea, hacia: EstadoTarea): void {
  if (desde === hacia) return;
  const permitidas = TRANSICIONES_VALIDAS[desde] ?? [];
  if (!permitidas.includes(hacia)) {
    throw new TransicionTareaInvalidaError(desde, hacia);
  }
}

export function esEstadoCerrado(estado: EstadoTarea): boolean {
  return ESTADOS_CERRADOS.includes(estado);
}

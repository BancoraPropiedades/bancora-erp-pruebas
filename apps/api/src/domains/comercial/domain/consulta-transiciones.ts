import {
  ESTADO_CONSULTA,
  type EstadoConsultaCodigo,
} from '@domains/plataforma/domain/catalogo-tipos.const';

/**
 * Embudo de la Consulta (2026-11-18: la Consulta absorbió al Lead, este
 * archivo reemplaza a `lead-transiciones.ts`). Qué transición es válida es
 * una regla de la capa de Aplicación, no de la base de datos
 * (docs/02_DATABASE_DESIGN.md §29.13 punto 21) — los estados son Catálogo,
 * así que ajustar el embudo no pide migración.
 *
 * Una consulta registrada "en caliente" muchas veces ya viene charlada: por
 * eso desde Nueva se puede pasar directo a Buscando opciones.
 */
const E = ESTADO_CONSULTA;
const ACTIVOS: EstadoConsultaCodigo[] = [E.CONTACTADA, E.ACTIVA, E.PROPUESTA, E.NEGOCIACION];

const TRANSICIONES_VALIDAS: Record<EstadoConsultaCodigo, EstadoConsultaCodigo[]> = {
  [E.NUEVA]: [E.CONTACTADA, E.ACTIVA, E.PERDIDA, E.PAUSADA],
  [E.CONTACTADA]: [E.ACTIVA, E.PERDIDA, E.PAUSADA],
  [E.ACTIVA]: [E.PROPUESTA, E.PERDIDA, E.PAUSADA],
  [E.PROPUESTA]: [E.NEGOCIACION, E.ACTIVA, E.PERDIDA, E.PAUSADA],
  [E.NEGOCIACION]: [E.GANADA, E.PROPUESTA, E.PERDIDA, E.PAUSADA],
  [E.GANADA]: [],
  [E.PERDIDA]: [],
  // Pausada se retoma en cualquier etapa abierta.
  [E.PAUSADA]: [...ACTIVOS, E.PERDIDA],
};

const ESTADOS_CERRADOS: EstadoConsultaCodigo[] = [E.GANADA, E.PERDIDA];

/** Estados en los que la consulta sigue viva (para "abiertas" en listados y en Inicio). */
export const ESTADOS_ABIERTOS: EstadoConsultaCodigo[] = [E.NUEVA, ...ACTIVOS, E.PAUSADA];

export class TransicionConsultaInvalidaError extends Error {
  constructor(desde: string, hacia: string) {
    super(`No se puede pasar una consulta de "${desde}" a "${hacia}".`);
    this.name = 'TransicionConsultaInvalidaError';
  }
}

export class MotivoPerdidaRequeridoError extends Error {
  constructor() {
    super('Para marcar una consulta como perdida hay que elegir el motivo.');
    this.name = 'MotivoPerdidaRequeridoError';
  }
}

export function esEstadoConsulta(codigo: string): codigo is EstadoConsultaCodigo {
  return codigo in TRANSICIONES_VALIDAS;
}

/** Lanza si la transición no es válida. */
export function validarTransicionConsulta(desde: string, hacia: string): void {
  if (desde === hacia) return;
  if (!esEstadoConsulta(hacia)) throw new TransicionConsultaInvalidaError(desde, hacia);
  // Un estado viejo (de antes de la unificación) se puede llevar a cualquier etapa.
  const permitidas = esEstadoConsulta(desde)
    ? TRANSICIONES_VALIDAS[desde]
    : Object.keys(TRANSICIONES_VALIDAS);
  if (!permitidas.includes(hacia)) throw new TransicionConsultaInvalidaError(desde, hacia);
}

export function esEstadoCerrado(estado: string): boolean {
  return (ESTADOS_CERRADOS as string[]).includes(estado);
}

/** Perder una consulta exige el motivo. */
export function validarMotivoPerdida(
  hacia: string,
  motivoPerdidaId: string | null | undefined,
): void {
  if (hacia === E.PERDIDA && !motivoPerdidaId) throw new MotivoPerdidaRequeridoError();
}

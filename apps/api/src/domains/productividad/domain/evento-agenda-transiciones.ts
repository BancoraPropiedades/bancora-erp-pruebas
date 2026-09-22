import { EstadoEventoAgenda } from '@prisma/client';

/**
 * Transiciones válidas de Evento de Agenda (docs/01_5_DOMAIN_MODEL.md §6:
 * "se crea al planificarse; transita hacia un resultado (realizado, no
 * realizado, reprogramado); permanece como historia una vez resuelto").
 *
 * REPROGRAMADO no es una transición in-place hacia la que este módulo deje
 * el registro: cuando se reprograma, el evento actual se cierra en
 * REPROGRAMADO y `EventosAgendaService.reprogramar` crea una fila nueva en
 * PLANIFICADO con la fecha nueva — nunca se sobrescribe `fechaHora` de un
 * evento ya planificado (mismo principio de no editar un hecho registrado
 * que ya rige a `ContratoEvento`).
 */
const TRANSICIONES_VALIDAS: Record<EstadoEventoAgenda, EstadoEventoAgenda[]> = {
  [EstadoEventoAgenda.PLANIFICADO]: [
    EstadoEventoAgenda.REALIZADO,
    EstadoEventoAgenda.NO_REALIZADO,
    EstadoEventoAgenda.REPROGRAMADO,
  ],
  [EstadoEventoAgenda.REALIZADO]: [],
  [EstadoEventoAgenda.NO_REALIZADO]: [],
  [EstadoEventoAgenda.REPROGRAMADO]: [],
};

const ESTADOS_CERRADOS: EstadoEventoAgenda[] = [
  EstadoEventoAgenda.REALIZADO,
  EstadoEventoAgenda.NO_REALIZADO,
  EstadoEventoAgenda.REPROGRAMADO,
];

export class TransicionEventoAgendaInvalidaError extends Error {
  constructor(desde: string, hacia: string) {
    super(`No se puede pasar un Evento de Agenda de "${desde}" a "${hacia}".`);
    this.name = 'TransicionEventoAgendaInvalidaError';
  }
}

/** Lanza si la transición no es válida — no impide nada por sí sola, la Aplicación decide qué hacer con el error. */
export function validarTransicionEventoAgenda(desde: EstadoEventoAgenda, hacia: EstadoEventoAgenda): void {
  if (desde === hacia) return;
  const permitidas = TRANSICIONES_VALIDAS[desde] ?? [];
  if (!permitidas.includes(hacia)) {
    throw new TransicionEventoAgendaInvalidaError(desde, hacia);
  }
}

export function esEstadoCerrado(estado: EstadoEventoAgenda): boolean {
  return ESTADOS_CERRADOS.includes(estado);
}

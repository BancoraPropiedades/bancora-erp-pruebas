import { EstadoEventoAgenda } from '@prisma/client';

/**
 * Transiciones válidas de Evento de Agenda (docs/01_5_DOMAIN_MODEL.md §6:
 * "se crea al planificarse; transita hacia un resultado (realizado, no
 * realizado, reprogramado); permanece como historia una vez resuelto").
 *
 * Desde 2026-09-22 los estados vigentes son los de Google Calendar:
 * CONFIRMADO y TENTATIVO se alternan libremente, y CANCELADO cierra el
 * evento igual que borrarlo en Google. REALIZADO/NO_REALIZADO son el
 * resultado y solo se registran en Bancora.
 *
 * REPROGRAMADO no es una transición in-place hacia la que este módulo deje
 * el registro: cuando se reprograma, el evento actual se cierra en
 * REPROGRAMADO y `EventosAgendaService.reprogramar` crea una fila nueva
 * vigente con la fecha nueva — nunca se sobrescribe `fechaHora` de un
 * evento ya registrado (mismo principio que rige a `ContratoEvento`).
 */
const DESDE_VIGENTE: EstadoEventoAgenda[] = [
  EstadoEventoAgenda.CANCELADO,
  EstadoEventoAgenda.REALIZADO,
  EstadoEventoAgenda.NO_REALIZADO,
  EstadoEventoAgenda.REPROGRAMADO,
];

const TRANSICIONES_VALIDAS: Record<EstadoEventoAgenda, EstadoEventoAgenda[]> = {
  [EstadoEventoAgenda.CONFIRMADO]: [EstadoEventoAgenda.TENTATIVO, ...DESDE_VIGENTE],
  [EstadoEventoAgenda.TENTATIVO]: [EstadoEventoAgenda.CONFIRMADO, ...DESDE_VIGENTE],
  [EstadoEventoAgenda.CANCELADO]: [],
  [EstadoEventoAgenda.REALIZADO]: [],
  [EstadoEventoAgenda.NO_REALIZADO]: [],
  [EstadoEventoAgenda.REPROGRAMADO]: [],
};

const ESTADOS_VIGENTES: EstadoEventoAgenda[] = [EstadoEventoAgenda.CONFIRMADO, EstadoEventoAgenda.TENTATIVO];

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

/** Vigente = todavía puede ocurrir (Confirmado o Tentativo); todo lo demás ya es historia. */
export function esEstadoVigente(estado: EstadoEventoAgenda): boolean {
  return ESTADOS_VIGENTES.includes(estado);
}

export function esEstadoCerrado(estado: EstadoEventoAgenda): boolean {
  return !esEstadoVigente(estado);
}

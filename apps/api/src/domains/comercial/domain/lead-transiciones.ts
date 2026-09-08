import { ESTADO_LEAD, type EstadoLeadCodigo } from '@domains/plataforma/domain/catalogo-tipos.const';

/**
 * Transiciones válidas de Lead (docs/02_DATABASE_DESIGN.md §29.13 punto 21:
 * "qué transición es válida desde qué estado es una regla de la capa de
 * Aplicación, no de este documento ni de la base de datos" — mismo
 * criterio ya aplicado a Reserva). No es una regla de negocio cerrada
 * (docs/01_5_DOMAIN_MODEL.md v1.4, punto 4: "no inventes estados ni
 * reglas comerciales definitivas") — es la propuesta ya aprobada como
 * punto de partida en la Etapa 1, flexible sin necesidad de migración
 * porque `estado_lead` es Catálogo.
 */
const TRANSICIONES_VALIDAS: Record<EstadoLeadCodigo, EstadoLeadCodigo[]> = {
  [ESTADO_LEAD.NUEVO]: [ESTADO_LEAD.CONTACTADO, ESTADO_LEAD.PERDIDO, ESTADO_LEAD.PAUSADO],
  [ESTADO_LEAD.CONTACTADO]: [ESTADO_LEAD.CALIFICANDO, ESTADO_LEAD.PERDIDO, ESTADO_LEAD.PAUSADO],
  [ESTADO_LEAD.CALIFICANDO]: [ESTADO_LEAD.ACTIVO, ESTADO_LEAD.PERDIDO, ESTADO_LEAD.PAUSADO],
  [ESTADO_LEAD.ACTIVO]: [ESTADO_LEAD.PROPUESTA, ESTADO_LEAD.PERDIDO, ESTADO_LEAD.PAUSADO],
  [ESTADO_LEAD.PROPUESTA]: [ESTADO_LEAD.NEGOCIACION, ESTADO_LEAD.ACTIVO, ESTADO_LEAD.PERDIDO, ESTADO_LEAD.PAUSADO],
  [ESTADO_LEAD.NEGOCIACION]: [ESTADO_LEAD.CONVERTIDO, ESTADO_LEAD.PROPUESTA, ESTADO_LEAD.PERDIDO, ESTADO_LEAD.PAUSADO],
  [ESTADO_LEAD.CONVERTIDO]: [],
  [ESTADO_LEAD.PERDIDO]: [],
  // Pausado es recuperable (Etapa 1, sección 4): puede reanudar hacia
  // cualquier estado activo previo a Convertido/Perdido.
  [ESTADO_LEAD.PAUSADO]: [
    ESTADO_LEAD.CONTACTADO,
    ESTADO_LEAD.CALIFICANDO,
    ESTADO_LEAD.ACTIVO,
    ESTADO_LEAD.PROPUESTA,
    ESTADO_LEAD.NEGOCIACION,
    ESTADO_LEAD.PERDIDO,
  ],
};

const ESTADOS_CERRADOS: EstadoLeadCodigo[] = [ESTADO_LEAD.CONVERTIDO, ESTADO_LEAD.PERDIDO];

export class TransicionLeadInvalidaError extends Error {
  constructor(desde: string, hacia: string) {
    super(`No se puede pasar un Lead de "${desde}" a "${hacia}".`);
    this.name = 'TransicionLeadInvalidaError';
  }
}

export class MotivoPerdidaRequeridoError extends Error {
  constructor() {
    super('Un Lead que pasa a "perdido" requiere motivo_perdida.');
    this.name = 'MotivoPerdidaRequeridoError';
  }
}

/** Lanza si la transición no es válida — no impide nada por sí sola, la Aplicación decide qué hacer con el error. */
export function validarTransicionLead(desde: EstadoLeadCodigo, hacia: EstadoLeadCodigo): void {
  if (desde === hacia) return;
  const permitidas = TRANSICIONES_VALIDAS[desde] ?? [];
  if (!permitidas.includes(hacia)) {
    throw new TransicionLeadInvalidaError(desde, hacia);
  }
}

export function esEstadoCerrado(estado: EstadoLeadCodigo): boolean {
  return ESTADOS_CERRADOS.includes(estado);
}

/** Invariante explícita del pedido: motivo de pérdida obligatorio al pasar a Perdido. */
export function validarMotivoPerdida(hacia: EstadoLeadCodigo, motivoPerdidaId: string | null | undefined): void {
  if (hacia === ESTADO_LEAD.PERDIDO && !motivoPerdidaId) {
    throw new MotivoPerdidaRequeridoError();
  }
}

/**
 * Proveniencia por campo lógico de una Consulta (docs/00_6_DATA_PHILOSOPHY.md
 * §18.6; docs/02_DATABASE_DESIGN.md §29.10 — decisión A, JSONB en
 * `consultas.proveniencia_campos`). Un dato con proveniencia distinta de
 * HUMAN_CONFIRMED nunca debe tratarse ni presentarse como equivalente a uno
 * confirmado (invariante 26, docs/01_5_DOMAIN_MODEL.md v1.4).
 */
export const ORIGEN_DATO = {
  HUMAN_CONFIRMED: 'HUMAN_CONFIRMED',
  IMPORTED: 'IMPORTED',
  AI_EXTRACTED: 'AI_EXTRACTED',
  AI_INFERRED: 'AI_INFERRED',
  PENDING: 'PENDING',
} as const;

export type OrigenDato = (typeof ORIGEN_DATO)[keyof typeof ORIGEN_DATO];

export interface ProvenienciaCampo {
  origen: OrigenDato;
  confirmadoPor: string | null;
  confirmadoEn: string | null;
}

export type ProvenienciaCampos = Record<string, ProvenienciaCampo>;

/** Campos de Consulta a los que aplica proveniencia (los que puede llenar una automatización). */
export const CAMPOS_CON_PROVENIENCIA = [
  'operacionBuscadaId',
  'presupuestoMonto',
  'presupuestoMonedaId',
  'ubicacionBuscada',
  'ambientes',
  'dormitorios',
  'banos',
  'superficieM2',
  'cochera',
] as const;

export type CampoConProveniencia = (typeof CAMPOS_CON_PROVENIENCIA)[number];

export function esCampoConProveniencia(campo: string): campo is CampoConProveniencia {
  return (CAMPOS_CON_PROVENIENCIA as readonly string[]).includes(campo);
}

/**
 * Marca un campo como confirmado por una persona — la única transición de
 * proveniencia que la UI puede disparar directamente (confirmar/corregir).
 * Nunca al revés: nada en el sistema puede "desconfirmar" automáticamente
 * un dato ya confirmado por una persona.
 */
export function confirmarCampo(
  actual: ProvenienciaCampos | null | undefined,
  campo: CampoConProveniencia,
  usuarioId: string,
): ProvenienciaCampos {
  return {
    ...(actual ?? {}),
    [campo]: {
      origen: ORIGEN_DATO.HUMAN_CONFIRMED,
      confirmadoPor: usuarioId,
      confirmadoEn: new Date().toISOString(),
    },
  };
}

/** Usado al crear/actualizar una Consulta con datos que no vinieron de una automatización. */
export function marcarComoHumano(campos: CampoConProveniencia[], usuarioId: string): ProvenienciaCampos {
  const ahora = new Date().toISOString();
  return Object.fromEntries(
    campos.map((campo) => [campo, { origen: ORIGEN_DATO.HUMAN_CONFIRMED, confirmadoPor: usuarioId, confirmadoEn: ahora }]),
  );
}

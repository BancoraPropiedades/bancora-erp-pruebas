/**
 * Mismo reparto que la API (`apps/api/.../domain/caracteristicas.ts`,
 * 2026-10-10): las comerciales dependen de cada operación y van en la
 * Oferta; el resto del catálogo `caracteristica_propiedad` es físico y va en
 * la Propiedad. Si se agrega una comercial, cambiarla en los dos lados.
 */
export const CARACTERISTICAS_COMERCIALES: readonly string[] = ['amoblado', 'acepta_mascotas', 'apto_credito'];

export function esCaracteristicaComercial(codigo: string): boolean {
  return CARACTERISTICAS_COMERCIALES.includes(codigo);
}

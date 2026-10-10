/**
 * Características de una Propiedad u Oferta (catálogo `caracteristica_propiedad`).
 * Desde 2026-10-10 (decisión del usuario) se reparten así:
 * - **físicas** (pileta, parrilla, calefacción, balcón…): son del inmueble y
 *   viven en la Propiedad (`propiedad_caracteristicas`);
 * - **comerciales** (amoblado, acepta mascotas, apto crédito): dependen de
 *   cada operación y siguen en la Oferta (`oferta_caracteristicas`).
 * Cualquier código nuevo del catálogo se considera físico salvo que se
 * agregue acá.
 */
export const CARACTERISTICAS_COMERCIALES: readonly string[] = ['amoblado', 'acepta_mascotas', 'apto_credito'];

export function esCaracteristicaComercial(codigo: string): boolean {
  return CARACTERISTICAS_COMERCIALES.includes(codigo);
}

export function separarCaracteristicas(codigos: string[]): { fisicas: string[]; comerciales: string[] } {
  return {
    fisicas: codigos.filter((c) => !esCaracteristicaComercial(c)),
    comerciales: codigos.filter(esCaracteristicaComercial),
  };
}

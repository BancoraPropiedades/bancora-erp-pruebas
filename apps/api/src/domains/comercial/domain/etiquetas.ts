/**
 * Código estable de una etiqueta a partir de cómo la escribió el usuario
 * (2026-11-24): sin acentos ni mayúsculas, espacios como guion bajo. Así
 * "Inversor", "inversor " e "INVERSOR" son la misma etiqueta.
 */
export function codigoDeEtiqueta(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

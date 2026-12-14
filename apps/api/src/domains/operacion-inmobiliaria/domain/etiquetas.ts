/** Sin acentos, mayúsculas ni espacios de más: "Mono Ana" y "mono  ana" son lo mismo. */
export function claveTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Etiquetas de una Propiedad (2026-12-14): sin vacías ni repetidas, en el orden en que se cargaron. */
export function limpiarEtiquetas(etiquetas: string[]): string[] {
  const vistas = new Map<string, string>();
  for (const e of etiquetas) {
    const texto = e.replace(/\s+/g, ' ').trim();
    const clave = claveTexto(texto);
    if (clave && !vistas.has(clave)) vistas.set(clave, texto);
  }
  return [...vistas.values()];
}

/** Prefijo de los valores de catálogo que creó el equipo, para no confundirlos con los de fábrica. */
export const PREFIJO_CARACTERISTICA_LIBRE = 'libre_';

/** Código de catálogo de una característica creada al vuelo; null si el nombre no tiene letras ni números. */
export function codigoCaracteristicaLibre(nombre: string): string | null {
  const base = claveTexto(nombre)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base ? PREFIJO_CARACTERISTICA_LIBRE + base : null;
}

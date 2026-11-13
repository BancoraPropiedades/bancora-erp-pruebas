/**
 * Reglas de la nota personal (2026-11-12, fase 7 del plan de mejoras).
 * Funciones puras: sin base ni red.
 */
export interface ItemNota {
  texto: string;
  hecho: boolean;
}

export const MAX_ITEMS = 100;
export const MAX_TEXTO_ITEM = 500;

export const COLORES_NOTA = ['rojo', 'naranja', 'amarillo', 'verde', 'celeste', 'azul', 'violeta', 'gris'] as const;
export type ColorNota = (typeof COLORES_NOTA)[number];

/** Recorta espacios y descarta ítems vacíos; respeta el orden. */
export function normalizarItems(items: { texto: string; hecho?: boolean }[]): ItemNota[] {
  return items
    .map((i) => ({ texto: i.texto.trim().slice(0, MAX_TEXTO_ITEM), hecho: Boolean(i.hecho) }))
    .filter((i) => i.texto !== '')
    .slice(0, MAX_ITEMS);
}

/** La lista como texto plano, para el historial ("☐ pan" / "☑ leche"). */
export function itemsComoTexto(items: ItemNota[] | null): string | null {
  if (!items || items.length === 0) return null;
  return items.map((i) => `${i.hecho ? '☑' : '☐'} ${i.texto}`).join('\n');
}

/**
 * ¿Cambió el texto de la lista? Tildar o destildar no cuenta (no merece una
 * versión en el historial); agregar, quitar, reordenar o reescribir, sí.
 */
export function cambioTextoDeItems(antes: ItemNota[] | null, despues: ItemNota[] | null): boolean {
  const a = (antes ?? []).map((i) => i.texto);
  const b = (despues ?? []).map((i) => i.texto);
  return a.length !== b.length || a.some((t, i) => t !== b[i]);
}

/** Lee `items` de la base (Json) de forma segura. */
export function leerItems(valor: unknown): ItemNota[] | null {
  if (!Array.isArray(valor)) return null;
  return valor
    .filter((v): v is { texto: unknown; hecho?: unknown } => typeof v === 'object' && v !== null && 'texto' in v)
    .map((v) => ({ texto: String(v.texto), hecho: Boolean(v.hecho) }));
}

/**
 * Título de la Tarea que sale de una nota entera: el título de la nota, o
 * la primera línea del texto, o el primer ítem pendiente — recortado.
 */
export function tituloDeTarea(nota: { titulo: string | null; contenido: string | null; items: ItemNota[] | null }): string {
  const candidato =
    nota.titulo?.trim() ||
    nota.contenido?.trim().split('\n')[0]?.trim() ||
    nota.items?.find((i) => !i.hecho)?.texto ||
    nota.items?.[0]?.texto ||
    'Nota';
  return candidato.length > 120 ? `${candidato.slice(0, 117)}…` : candidato;
}

/** Descripción de la Tarea que sale de una nota entera: el texto completo o la lista. */
export function descripcionDeTarea(nota: { contenido: string | null; items: ItemNota[] | null }): string | undefined {
  return nota.contenido?.trim() || itemsComoTexto(nota.items) || undefined;
}

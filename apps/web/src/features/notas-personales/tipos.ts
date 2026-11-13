/** Nota personal (2026-11-12, fase 7 del plan de mejoras). */
export interface ItemNota {
  texto: string;
  hecho: boolean;
}

export interface NotaPersonal {
  id: string;
  titulo: string | null;
  contenido: string | null;
  items: ItemNota[] | null;
  color: ColorNota | null;
  fijadaAt: string | null;
  archivadaAt: string | null;
  createdAt: string;
  updatedAt: string;
  editadaAt: string | null;
  contacto: { id: string; nombreCompleto: string } | null;
  propiedad: { id: string; direccionCalle: string; direccionAltura: string; direccionUnidad: string | null } | null;
}

export const COLORES_NOTA = ['rojo', 'naranja', 'amarillo', 'verde', 'celeste', 'azul', 'violeta', 'gris'] as const;
export type ColorNota = (typeof COLORES_NOTA)[number];

export const ETIQUETA_COLOR: Record<ColorNota, string> = {
  rojo: 'Rojo',
  naranja: 'Naranja',
  amarillo: 'Amarillo',
  verde: 'Verde',
  celeste: 'Celeste',
  azul: 'Azul',
  violeta: 'Violeta',
  gris: 'Gris',
};

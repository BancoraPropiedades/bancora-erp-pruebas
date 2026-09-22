import { z } from 'zod';

/**
 * Contrato del blueprint de diapositivas de una `PlantillaPresentacion`
 * (campo `slides`, `Json` en Prisma — este archivo es la única fuente de
 * verdad de su forma) y del contenido que la IA redacta para llenarlo
 * (`Presentacion.contenidoIa`). Un blueprint fija tipo y cantidad de
 * diapositivas; el contenido generado debe calzar 1 a 1 con él, en el
 * mismo orden — `PresentacionesService` valida esa correspondencia antes
 * de renderizar el .pptx.
 */
export const TIPOS_SLIDE = ['portada', 'contenido', 'imagen_texto', 'cierre'] as const;
export type TipoSlide = (typeof TIPOS_SLIDE)[number];

export const slideBlueprintSchema = z.object({
  tipo: z.enum(TIPOS_SLIDE),
  /** Lo que se le muestra a quien arma la plantilla (ej. "Portada", "Beneficios clave"). No lo usa la IA. */
  etiqueta: z.string().min(1),
});
export type SlideBlueprint = z.infer<typeof slideBlueprintSchema>;

export const plantillaSlidesSchema = z.array(slideBlueprintSchema).min(1, 'La plantilla necesita al menos una diapositiva.').max(20);

export const slideContenidoSchema = z.object({
  titulo: z.string().min(1),
  bullets: z.array(z.string().min(1)).optional(),
  cuerpo: z.string().optional(),
});
export type SlideContenido = z.infer<typeof slideContenidoSchema>;

export const contenidoIaSchema = z.object({
  titulo: z.string().min(1),
  slides: z.array(slideContenidoSchema).min(1),
});
export type ContenidoIa = z.infer<typeof contenidoIaSchema>;

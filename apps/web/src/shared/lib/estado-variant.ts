import type { BadgeVariant } from '@/shared/ui';

/**
 * Mapeo puramente visual código→variante semántica de `Badge`. No es una
 * regla de negocio (esas viven en `apps/api`) — si el código no está acá,
 * cae en "neutral", nunca rompe la pantalla.
 */
const VARIANTES: Record<string, BadgeVariant> = {
  // estado_lead
  nuevo: 'info',
  contactado: 'info',
  calificando: 'warning',
  activo: 'success',
  propuesta: 'warning',
  negociacion: 'warning',
  convertido: 'success',
  perdido: 'danger',
  pausado: 'neutral',
  // estado_consulta
  nueva: 'info',
  en_analisis: 'warning',
  activa: 'success',
  satisfecha: 'success',
  cancelada: 'danger',
  archivada: 'neutral',
  // estado_publicacion_oferta
  borrador: 'neutral',
  publicada: 'success',
  retirada: 'danger',
  // estado de Contrato (calculado, docs/02_DATABASE_DESIGN.md §6 — Patrón H)
  vigente: 'success',
  por_vencer: 'warning',
  finalizado: 'neutral',
  rescindido: 'danger',
  // estado de Cartera (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección C)
  inactiva: 'neutral',
};

export function varianteEstado(codigo: string): BadgeVariant {
  return VARIANTES[codigo] ?? 'neutral';
}

import type { EstadoPropiedad } from './api/types';
import type { BadgeVariant } from '@/shared/ui';

/** Etiqueta y color de cada estado comercial de una Propiedad (puramente visual). */
export const ESTADOS_PROPIEDAD: { valor: EstadoPropiedad; etiqueta: string; variante: BadgeVariant }[] = [
  { valor: 'DISPONIBLE', etiqueta: 'Disponible', variante: 'success' },
  { valor: 'RESERVADA', etiqueta: 'Reservada', variante: 'warning' },
  { valor: 'ALQUILADA', etiqueta: 'Alquilada', variante: 'info' },
  { valor: 'VENDIDA', etiqueta: 'Vendida', variante: 'neutral' },
  { valor: 'RETIRADA', etiqueta: 'Retirada', variante: 'danger' },
];

export function estadoPropiedad(valor: EstadoPropiedad) {
  return ESTADOS_PROPIEDAD.find((e) => e.valor === valor) ?? ESTADOS_PROPIEDAD[0]!;
}

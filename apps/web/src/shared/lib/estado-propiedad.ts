import type { EstadoPropiedad } from './api/types';
import type { BadgeVariant } from '@/shared/ui';

/** Etiqueta y color de cada estado comercial de una Propiedad (puramente visual). Colores pedidos por el usuario (2026-10-28): disponible verde, reservada amarilla, alquilada/vendida roja, retirada gris. */
export const ESTADOS_PROPIEDAD: { valor: EstadoPropiedad; etiqueta: string; variante: BadgeVariant }[] = [
  { valor: 'DISPONIBLE', etiqueta: 'Disponible', variante: 'success' },
  { valor: 'RESERVADA', etiqueta: 'Reservada', variante: 'warning' },
  { valor: 'ALQUILADA', etiqueta: 'Alquilada', variante: 'danger' },
  { valor: 'VENDIDA', etiqueta: 'Vendida', variante: 'danger' },
  { valor: 'RETIRADA', etiqueta: 'Retirada', variante: 'neutral' },
];

export function estadoPropiedad(valor: EstadoPropiedad) {
  return ESTADOS_PROPIEDAD.find((e) => e.valor === valor) ?? ESTADOS_PROPIEDAD[0]!;
}

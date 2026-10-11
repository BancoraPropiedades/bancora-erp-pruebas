import type { BadgeVariant } from '@/shared/ui';
import type { EstadoLiquidacion } from './api/types';

/** Etiqueta y color de cada estado de una Liquidación (2026-10-10). */
export const ESTADO_LIQUIDACION: Record<EstadoLiquidacion, { etiqueta: string; variante: BadgeVariant }> = {
  BORRADOR: { etiqueta: 'Borrador', variante: 'warning' },
  CERRADA: { etiqueta: 'Cerrada', variante: 'success' },
  PAGADA: { etiqueta: 'Pagada', variante: 'info' },
};

export const ETIQUETA_PAGADOR: Record<string, string> = {
  BANCORA: 'Bancora',
  INQUILINO: 'Inquilino',
  PROPIETARIO: 'Propietario',
};

/** "Septiembre de 2026" a partir del primer día del período (fecha `@db.Date`, en UTC). */
export function nombrePeriodo(periodoDesde: string): string {
  const texto = new Date(periodoDesde).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "2026-09" del mes anterior al actual: lo habitual es liquidar el mes que terminó. */
export function mesAnterior(): string {
  const hoy = new Date();
  const anterior = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 1, 1));
  return anterior.toISOString().slice(0, 7);
}

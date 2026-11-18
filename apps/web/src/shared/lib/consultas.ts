import type { Consulta } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';

/** "Venta · Melipal · hasta USD 180.000" — lo que busca una consulta, en una línea. */
export function resumenBusqueda(
  c: Pick<
    Consulta,
    'operacionBuscada' | 'ubicacionBuscada' | 'presupuestoMonto' | 'presupuestoMoneda'
  >,
): string {
  return [
    c.operacionBuscada?.etiqueta,
    c.ubicacionBuscada,
    c.presupuestoMonto
      ? `hasta ${formatMonto(c.presupuestoMonto, c.presupuestoMoneda?.codigo)}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Etapas en las que la consulta sigue viva (mismo criterio que la API). */
export const ESTADOS_CONSULTA_CERRADOS = new Set(['ganada', 'perdida']);

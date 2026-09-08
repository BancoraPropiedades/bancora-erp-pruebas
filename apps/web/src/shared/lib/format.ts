/** Formateo compartido de fechas/moneda para las pantallas del CRM. */

export function formatFecha(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatFechaHora(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMonto(monto: string | number | null | undefined, monedaCodigo?: string): string {
  if (monto === null || monto === undefined) return '—';
  const numero = typeof monto === 'string' ? Number(monto) : monto;
  const formateado = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(numero);
  return monedaCodigo ? `${monedaCodigo} ${formateado}` : formateado;
}

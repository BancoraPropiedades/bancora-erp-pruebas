/** Formateo compartido de fechas/moneda para las pantallas del CRM. */

const TZ_ARGENTINA = 'America/Argentina/Buenos_Aires';

export function formatFecha(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-AR', {
    timeZone: TZ_ARGENTINA,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Para campos `@db.Date` (vencimientos, vigencias, fechas de cobro/gasto):
 * la API los manda como medianoche UTC ("2026-09-30T00:00:00.000Z"), y
 * `formatFecha` los pasaría a hora Argentina mostrando el día anterior. Se
 * formatea en UTC para mostrar el día tal cual se guardó.
 */
export function formatDia(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-AR', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** "1 dic", o "1 dic 2025" si no es de este año: para listas angostas (rediseño 2026-12). */
export function formatDiaCorto(iso: string | null | undefined): string {
  if (!iso) return '—';
  const fecha = new Date(iso);
  const esteAnio = fecha.getUTCFullYear() === Number(hoyISOArgentina().slice(0, 4));
  return fecha
    .toLocaleDateString('es-AR', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      ...(esteAnio ? {} : { year: 'numeric' }),
    })
    .replace(/ de /g, ' ')
    .replace('.', '');
}

export function formatFechaHora(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-AR', {
    timeZone: TZ_ARGENTINA,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMonto(
  monto: string | number | null | undefined,
  monedaCodigo?: string,
): string {
  if (monto === null || monto === undefined) return '—';
  const numero = typeof monto === 'string' ? Number(monto) : monto;
  const formateado = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(numero);
  return monedaCodigo ? `${monedaCodigo} ${formateado}` : formateado;
}

/** Como `formatMonto` pero con los centavos, si los hay: para comprobantes. */
export function formatMontoExacto(monto: string | number, monedaCodigo: string): string {
  const numero = Number(monto);
  const decimales = Math.round(numero * 100) % 100 === 0 ? 0 : 2;
  return `${monedaCodigo} ${new Intl.NumberFormat('es-AR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(numero)}`;
}

/** Fecha de "hoy" en huso horario Argentina, como YYYY-MM-DD — para comparar contra campos `@db.Date` (ej. `proximaAccionFecha`) sin desfasajes por el huso del servidor. */
export function hoyISOArgentina(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ_ARGENTINA }).format(new Date());
}

/** Hora actual (0-23) en huso horario Argentina — el proceso de Node puede correr en otro huso (ej. Vercel, UTC). */
export function horaActualArgentina(): number {
  return Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TZ_ARGENTINA,
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date()),
  );
}

export function formatFechaLarga(fecha: Date): string {
  const texto = fecha.toLocaleDateString('es-AR', {
    timeZone: TZ_ARGENTINA,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

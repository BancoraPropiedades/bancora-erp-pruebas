/**
 * Normaliza una fecha ISO al primer día de su mes, en UTC — usado para
 * `Cobranza.periodoDevengado` (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md;
 * cierre v1.4 de docs/02_DATABASE_DESIGN.md: el período devengado es
 * siempre "el mes", no un día puntual). Trabaja en UTC a propósito — evita
 * que la zona horaria del proceso corra la fecha un día para atrás/adelante.
 */
export function primerDiaDelMes(fechaIso: string): Date {
  const fecha = new Date(fechaIso);
  return new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), 1));
}

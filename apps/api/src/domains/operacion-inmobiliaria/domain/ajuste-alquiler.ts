/**
 * Aumentos de alquiler por índice (2026-12-02, pedido del usuario). Funciones
 * puras: sin base de datos ni red, para poder probarlas con números exactos.
 *
 * Reglas:
 * - El aumento toca cada `frecuenciaMeses` desde que empezó la condición
 *   vigente (`vigenteDesde`). Al confirmarlo nace una condición nueva desde
 *   esa fecha, así que el siguiente se cuenta desde ahí.
 * - ICL (BCRA, diario): monto × ICL(fecha del aumento) / ICL(inicio del
 *   período). Si un día no tiene valor se usa el último anterior (hasta 10 días).
 * - IPC (INDEC, mensual): monto × variación acumulada de los últimos
 *   `frecuenciaMeses` meses publicados antes del mes del aumento. INDEC
 *   publica a mitad de mes, así que se acepta como último el mes anterior al
 *   aumento o, si todavía no salió, el de dos meses antes.
 * - Porcentaje fijo: monto × (1 + porcentaje / 100).
 */

export type IndiceAjuste = 'ipc' | 'icl' | 'porcentaje_fijo';

export interface CondicionParaAjuste {
  monto: number;
  /** YYYY-MM-DD */
  vigenteDesde: string;
  indice: string | null;
  frecuenciaMeses: number | null;
  porcentaje: number | null;
}

/** Valores por fecha (YYYY-MM-DD → valor). IPC con fecha = primer día del mes. */
export type SerieIndice = Map<string, number>;

export type ResultadoAjuste =
  | { ok: true; factor: number; montoNuevo: number; variacionPct: number; detalle: string }
  | { ok: false; motivo: string };

const INDICES_CON_AUMENTO = new Set<string>(['ipc', 'icl', 'porcentaje_fijo']);
const DIAS_TOLERANCIA_ICL = 10;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const redondear = (n: number, decimales = 2) => {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
};
const numeroAR = (n: number, decimales = 2) =>
  n.toLocaleString('es-AR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

/** Suma meses a una fecha YYYY-MM-DD; si el día no existe en el mes destino, queda en el último día. */
export function sumarMeses(fecha: string, meses: number): string {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${anio}-${String(mes).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`;
}

const primerDiaDelMes = (fecha: string) => `${fecha.slice(0, 7)}-01`;
const mesLegible = (fecha: string) => `${MESES[Number(fecha.slice(5, 7)) - 1]} ${fecha.slice(0, 4)}`;

/** ¿Tiene aumentos programados? (índice con aumento + frecuencia; porcentaje fijo pide el porcentaje). */
export function tieneAumentos(c: CondicionParaAjuste): boolean {
  if (!c.indice || !INDICES_CON_AUMENTO.has(c.indice) || !c.frecuenciaMeses) return false;
  return c.indice !== 'porcentaje_fijo' || (c.porcentaje ?? 0) > 0;
}

/** Fecha del próximo aumento, o null si no hay aumentos o cae después del fin del contrato. */
export function proximoAjuste(c: CondicionParaAjuste, fechaFin?: string | null): string | null {
  if (!tieneAumentos(c)) return null;
  const fecha = sumarMeses(c.vigenteDesde, c.frecuenciaMeses!);
  if (fechaFin && fecha > fechaFin) return null;
  return fecha;
}

/** Último valor de la serie en o antes de `fecha`, dentro de la tolerancia. */
function valorEnOAntes(serie: SerieIndice, fecha: string, toleranciaDias: number): [string, number] | null {
  const limite = new Date(Date.parse(`${fecha}T00:00:00Z`) - toleranciaDias * 86_400_000).toISOString().slice(0, 10);
  let mejor: [string, number] | null = null;
  for (const [f, v] of serie) {
    if (f <= fecha && f >= limite && (!mejor || f > mejor[0])) mejor = [f, v];
  }
  return mejor;
}

/** Calcula el aumento que corresponde en `fechaAjuste` para la condición vigente. */
export function calcularAjuste(
  c: CondicionParaAjuste,
  fechaAjuste: string,
  series: { ipc?: SerieIndice; icl?: SerieIndice },
): ResultadoAjuste {
  if (!tieneAumentos(c)) return { ok: false, motivo: 'Este alquiler no tiene aumentos programados.' };

  let factor: number;
  let detalle: string;

  if (c.indice === 'porcentaje_fijo') {
    factor = 1 + c.porcentaje! / 100;
    detalle = `Porcentaje fijo pactado: +${numeroAR(c.porcentaje!)} %`;
  } else if (c.indice === 'icl') {
    const serie: SerieIndice = series.icl ?? new Map<string, number>();
    const base = valorEnOAntes(serie, c.vigenteDesde, DIAS_TOLERANCIA_ICL);
    const actual = valorEnOAntes(serie, fechaAjuste, DIAS_TOLERANCIA_ICL);
    if (!base) return { ok: false, motivo: `Falta el valor del ICL del ${c.vigenteDesde} (inicio del período).` };
    if (!actual) return { ok: false, motivo: `Todavía no hay valor del ICL para el ${fechaAjuste}.` };
    factor = actual[1] / base[1];
    detalle = `ICL ${numeroAR(base[1])} (${base[0]}) → ${numeroAR(actual[1])} (${actual[0]})`;
  } else {
    const serie: SerieIndice = series.ipc ?? new Map<string, number>();
    const mesAjuste = primerDiaDelMes(fechaAjuste);
    // Último mes publicado: el anterior al aumento o, si no salió todavía, el de dos meses antes.
    const candidatos = [sumarMeses(mesAjuste, -1), sumarMeses(mesAjuste, -2)];
    const ultimo = candidatos.find((m) => serie.has(m));
    if (!ultimo) {
      return { ok: false, motivo: `Todavía no se publicó el IPC de ${mesLegible(candidatos[1]!)} (INDEC).` };
    }
    const inicio = sumarMeses(ultimo, -c.frecuenciaMeses!);
    if (!serie.has(inicio)) return { ok: false, motivo: `Falta el IPC de ${mesLegible(inicio)}.` };
    factor = serie.get(ultimo)! / serie.get(inicio)!;
    detalle = `IPC acumulado ${mesLegible(sumarMeses(inicio, 1))} a ${mesLegible(ultimo)} (${c.frecuenciaMeses} meses)`;
  }

  const variacionPct = redondear((factor - 1) * 100);
  const montoNuevo = redondear(c.monto * factor);
  return {
    ok: true,
    factor: redondear(factor, 6),
    montoNuevo,
    variacionPct,
    detalle: `${detalle}: ${variacionPct >= 0 ? '+' : ''}${numeroAR(variacionPct)} %`,
  };
}

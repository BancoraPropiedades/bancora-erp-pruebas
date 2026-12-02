import { Prisma } from '@prisma/client';

type Decimal = Prisma.Decimal;
const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);
const CIEN = D(100);
const redondear = (v: Decimal) => v.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

/**
 * Cálculo de una Liquidación (2026-10-10). Función pura: sin base ni red.
 *
 * Reglas (docs/01_5_DOMAIN_MODEL.md v1.6):
 * - Bruto = lo efectivamente COBRADO del período × % de titularidad (inv. 29, 32).
 * - Comisión = sobre ese bruto, con el % del contrato de cada cobranza (inv. 29);
 *   o, si el contrato cobra una suma fija (2026-12-02), ese monto una sola vez
 *   por contrato y mes de canon cobrado, × % de titularidad (nunca más que lo cobrado).
 * - Gastos = importe × % de responsabilidad del propietario × % de titularidad
 *   (§17-ter), salvo que lo haya pagado el propio propietario: ya salió de su
 *   bolsillo y descontarlo de nuevo sería cobrárselo dos veces.
 * - Neto = bruto − gastos − comisión.
 * - Todo se expresa en UNA moneda (decisión del usuario): lo que está en la
 *   otra se convierte con `tipoCambio` (pesos por 1 dólar). Sin tipo de
 *   cambio, esa línea queda sin convertir y la Liquidación no puede cerrarse.
 */
export type MonedaLiquidacion = 'ARS' | 'USD';

export interface CobranzaACalcular {
  importe: Prisma.Decimal.Value;
  monedaCodigo: string;
  /** % de comisión del contrato de la cobranza (0 si no tiene, o si es fija). */
  comisionPorcentaje: Prisma.Decimal.Value;
  /**
   * Comisión fija por mes (2026-12-02): se cobra una vez por `clave`
   * (contrato + mes), en la primera cobranza de canon de ese mes.
   */
  comisionFija?: { clave: string; monto: Prisma.Decimal.Value; monedaCodigo: string } | null;
  /** La cobranza es de canon (la comisión fija solo va sobre el alquiler). */
  esCanon?: boolean;
}

export interface GastoACalcular {
  importe: Prisma.Decimal.Value;
  monedaCodigo: string;
  porcentajeResponsablePropietario: Prisma.Decimal.Value;
  pagador: 'BANCORA' | 'INQUILINO' | 'PROPIETARIO';
}

export interface EntradaLiquidacion {
  moneda: MonedaLiquidacion;
  tipoCambio: Prisma.Decimal.Value | null;
  porcentajeTitularidad: Prisma.Decimal.Value;
  cobranzas: CobranzaACalcular[];
  gastos: GastoACalcular[];
}

export interface LineaCobranzaCalculada {
  importeConvertido: Decimal | null;
  importeImputado: Decimal | null;
  comision: Decimal | null;
}

export interface LineaGastoCalculada {
  importeConvertido: Decimal | null;
  seDescuenta: boolean;
  importeImputado: Decimal | null;
}

export interface ResultadoLiquidacion {
  cobranzas: LineaCobranzaCalculada[];
  gastos: LineaGastoCalculada[];
  totalBruto: Decimal;
  totalGastos: Decimal;
  comision: Decimal;
  totalNeto: Decimal;
  /** Comisión / bruto (ponderada si hubo contratos con distinto %); nula sin cobranzas. */
  comisionPorcentajeAplicada: Decimal | null;
  /** Alguna línea en otra moneda quedó sin convertir. */
  faltaTipoCambio: boolean;
}

/** Convierte a la moneda de la Liquidación; `null` si hace falta un tipo de cambio que no hay. */
export function convertir(
  importe: Prisma.Decimal.Value,
  desde: string,
  hacia: MonedaLiquidacion,
  tipoCambio: Prisma.Decimal.Value | null,
): Decimal | null {
  const valor = D(importe);
  if (desde === hacia) return valor;
  if (tipoCambio === null || D(tipoCambio).lte(0)) return null;
  const tc = D(tipoCambio);
  if (desde === 'USD' && hacia === 'ARS') return redondear(valor.mul(tc));
  if (desde === 'ARS' && hacia === 'USD') return redondear(valor.div(tc));
  return null;
}

export function calcularLiquidacion(e: EntradaLiquidacion): ResultadoLiquidacion {
  const titularidad = D(e.porcentajeTitularidad).div(CIEN);
  let faltaTipoCambio = false;
  let totalBruto = D(0);
  let comision = D(0);
  let totalGastos = D(0);
  const fijasCobradas = new Set<string>();

  const cobranzas = e.cobranzas.map((c): LineaCobranzaCalculada => {
    const importeConvertido = convertir(c.importe, c.monedaCodigo, e.moneda, e.tipoCambio);
    if (!importeConvertido) {
      faltaTipoCambio = true;
      return { importeConvertido: null, importeImputado: null, comision: null };
    }
    const importeImputado = redondear(importeConvertido.mul(titularidad));
    let comisionLinea = redondear(importeImputado.mul(D(c.comisionPorcentaje)).div(CIEN));
    if (c.comisionFija) {
      comisionLinea = D(0);
      if (c.esCanon && !fijasCobradas.has(c.comisionFija.clave)) {
        const fija = convertir(
          c.comisionFija.monto,
          c.comisionFija.monedaCodigo,
          e.moneda,
          e.tipoCambio,
        );
        if (!fija) faltaTipoCambio = true;
        else {
          fijasCobradas.add(c.comisionFija.clave);
          const imputada = redondear(fija.mul(titularidad));
          comisionLinea = imputada.gt(importeImputado) ? importeImputado : imputada;
        }
      }
    }
    totalBruto = totalBruto.add(importeImputado);
    comision = comision.add(comisionLinea);
    return { importeConvertido, importeImputado, comision: comisionLinea };
  });

  const gastos = e.gastos.map((g): LineaGastoCalculada => {
    const seDescuenta = g.pagador !== 'PROPIETARIO' && D(g.porcentajeResponsablePropietario).gt(0);
    const importeConvertido = convertir(g.importe, g.monedaCodigo, e.moneda, e.tipoCambio);
    if (!importeConvertido) {
      if (seDescuenta) faltaTipoCambio = true;
      return { importeConvertido: null, seDescuenta, importeImputado: seDescuenta ? null : D(0) };
    }
    const importeImputado = seDescuenta
      ? redondear(
          importeConvertido.mul(D(g.porcentajeResponsablePropietario)).div(CIEN).mul(titularidad),
        )
      : D(0);
    totalGastos = totalGastos.add(importeImputado);
    return { importeConvertido, seDescuenta, importeImputado };
  });

  return {
    cobranzas,
    gastos,
    totalBruto,
    totalGastos,
    comision,
    totalNeto: totalBruto.sub(totalGastos).sub(comision),
    comisionPorcentajeAplicada: totalBruto.gt(0)
      ? comision.div(totalBruto).mul(CIEN).toDecimalPlaces(4)
      : null,
    faltaTipoCambio,
  };
}

/** Primer y último día del mes (fechas sin hora, en UTC como las columnas `@db.Date`). */
export function rangoDelMes(anio: number, mes: number): { desde: Date; hasta: Date } {
  return { desde: new Date(Date.UTC(anio, mes - 1, 1)), hasta: new Date(Date.UTC(anio, mes, 0)) };
}

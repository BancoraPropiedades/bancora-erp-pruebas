import { Prisma } from '@prisma/client';

/**
 * saldo(Cartera) = SUM(importe) de Movimientos donde es destino
 *                − SUM(importe) de Movimientos donde es origen
 *
 * (docs/01_5_DOMAIN_MODEL.md invariante 17; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md
 * sección C). Función pura: recibe los dos agregados ya calculados (una
 * Cartera no tiene columna `saldo` — se calcula siempre desde
 * `movimientos_financieros`, nunca desde una fila cacheada) y los combina.
 *
 * No excluye Movimientos "corregidos" de la suma — una corrección es un
 * Movimiento adicional con signo contrario, no un reemplazo del original
 * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección C/G); excluirlos
 * sería, de hecho, el error de doble contabilización que esa misma
 * especificación prohíbe.
 */
export function combinarSaldo(
  sumaComoDestino: Prisma.Decimal | null,
  sumaComoOrigen: Prisma.Decimal | null,
): Prisma.Decimal {
  const destino = sumaComoDestino ?? new Prisma.Decimal(0);
  const origen = sumaComoOrigen ?? new Prisma.Decimal(0);
  return destino.minus(origen);
}

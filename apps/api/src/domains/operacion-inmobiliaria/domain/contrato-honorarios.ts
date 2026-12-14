import { armarCuotas, type Cuota } from '@domains/financiero/domain/cuotas';

/**
 * Comisión de la operación (2026-12-14, pedido del usuario): se le cobra a
 * una parte del contrato, como monto fijo o como % de una base (el total del
 * contrato, el precio), en un pago o en cuotas mensuales. Es distinta de los
 * honorarios de administración, que se descuentan en cada liquidación.
 * Función pura.
 */
export interface HonorarioPedido {
  importe?: number | null;
  porcentaje?: number | null;
  base?: number | null;
  cuotas: number;
  primerVencimiento: string;
}

export interface HonorarioResuelto {
  importe: number;
  porcentaje: number | null;
  base: number | null;
  agenda: Cuota[];
}

export class HonorarioInvalidoError extends Error {}

export function resolverHonorario(p: HonorarioPedido): HonorarioResuelto {
  const esPorcentaje = p.porcentaje != null;
  if (esPorcentaje && !(p.porcentaje! > 0 && p.porcentaje! <= 100))
    throw new HonorarioInvalidoError('El porcentaje de la comisión tiene que estar entre 0 y 100.');
  if (esPorcentaje && !(p.base != null && p.base > 0))
    throw new HonorarioInvalidoError('Indicá sobre qué monto se calcula el porcentaje de la comisión.');
  const importe = esPorcentaje ? Math.round(p.base! * p.porcentaje!) / 100 : (p.importe ?? 0);
  if (!(importe > 0)) throw new HonorarioInvalidoError('Indicá el monto de la comisión.');
  if (Math.round(importe * 100) < p.cuotas)
    throw new HonorarioInvalidoError('El monto de la comisión es muy chico para esa cantidad de cuotas.');
  let agenda: Cuota[];
  try {
    agenda = armarCuotas(importe, p.cuotas, p.primerVencimiento.slice(0, 10));
  } catch (error) {
    throw new HonorarioInvalidoError(error instanceof Error ? error.message : 'Cuotas de la comisión inválidas.');
  }
  return {
    importe,
    porcentaje: esPorcentaje ? p.porcentaje! : null,
    base: esPorcentaje ? p.base! : null,
    agenda,
  };
}

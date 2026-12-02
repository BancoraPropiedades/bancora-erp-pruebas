/**
 * Comisión de un contrato (2026-12-02, pedido del usuario: "las comisiones
 * no siempre son un porcentaje"). Tres modos:
 * - PORCENTAJE: % sobre lo cobrado (como hasta ahora).
 * - FIJA: un monto por cada mes de canon cobrado.
 * - NINGUNA: sin comisión.
 * Función pura: valida lo que llega y devuelve qué guardar.
 */
export type TipoComisionCodigo = 'PORCENTAJE' | 'FIJA' | 'NINGUNA';

export interface ComisionPedida {
  comisionTipo?: TipoComisionCodigo;
  comisionPorcentaje?: number | null;
  comisionMonto?: number | null;
  comisionMonedaCodigo?: string | null;
}

export interface ComisionResuelta {
  comisionTipo: TipoComisionCodigo;
  comisionPorcentaje: number | null;
  comisionMonto: number | null;
  comisionMonedaCodigo: string | null;
}

export class ComisionInvalidaError extends Error {}

export function resolverComision(p: ComisionPedida, esLocacion: boolean): ComisionResuelta {
  // Sin modo explícito (clientes viejos): con porcentaje es porcentual; si no, sin comisión (una venta) o falta.
  const tipo =
    p.comisionTipo ?? (p.comisionPorcentaje != null ? 'PORCENTAJE' : esLocacion ? null : 'NINGUNA');
  if (!tipo)
    throw new ComisionInvalidaError(
      'Elegí la comisión del contrato: porcentaje, suma fija por mes o sin comisión.',
    );

  if (tipo === 'PORCENTAJE') {
    const pct = p.comisionPorcentaje;
    if (pct == null || !(pct > 0) || pct > 100)
      throw new ComisionInvalidaError('El porcentaje de comisión tiene que estar entre 0 y 100.');
    return {
      comisionTipo: tipo,
      comisionPorcentaje: pct,
      comisionMonto: null,
      comisionMonedaCodigo: null,
    };
  }
  if (tipo === 'FIJA') {
    if (p.comisionMonto == null || !(p.comisionMonto > 0))
      throw new ComisionInvalidaError('Indicá el monto fijo de la comisión por mes.');
    if (!p.comisionMonedaCodigo)
      throw new ComisionInvalidaError('Indicá la moneda de la comisión fija.');
    return {
      comisionTipo: tipo,
      comisionPorcentaje: null,
      comisionMonto: p.comisionMonto,
      comisionMonedaCodigo: p.comisionMonedaCodigo,
    };
  }
  return {
    comisionTipo: 'NINGUNA',
    comisionPorcentaje: null,
    comisionMonto: null,
    comisionMonedaCodigo: null,
  };
}

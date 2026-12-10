/**
 * Comisión de un contrato (2026-12-02, pedido del usuario: "las comisiones
 * no siempre son un porcentaje"). Tres modos:
 * - PORCENTAJE: % sobre lo cobrado (como hasta ahora).
 * - FIJA: un monto por cada mes de canon cobrado (poco común).
 * - UNICA: un monto que se cobra una sola vez (2026-12-02), al inquilino o
 *   al propietario: va a la agenda de cobros de Tesorería.
 * - NINGUNA: sin comisión.
 * Función pura: valida lo que llega y devuelve qué guardar.
 */
export type TipoComisionCodigo = 'PORCENTAJE' | 'FIJA' | 'UNICA' | 'NINGUNA';
export type PagadorComisionCodigo = 'INQUILINO' | 'PROPIETARIO';

export interface ComisionPedida {
  comisionTipo?: TipoComisionCodigo;
  comisionPorcentaje?: number | null;
  comisionMonto?: number | null;
  comisionMonedaCodigo?: string | null;
  comisionPagador?: PagadorComisionCodigo | null;
}

export interface ComisionResuelta {
  comisionTipo: TipoComisionCodigo;
  comisionPorcentaje: number | null;
  comisionMonto: number | null;
  comisionMonedaCodigo: string | null;
  comisionPagador: PagadorComisionCodigo | null;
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
      comisionPagador: null,
    };
  }
  if (tipo === 'FIJA' || tipo === 'UNICA') {
    const queFalta = tipo === 'FIJA' ? 'el monto fijo de la comisión por mes' : 'el monto de la comisión';
    if (p.comisionMonto == null || !(p.comisionMonto > 0)) throw new ComisionInvalidaError(`Indicá ${queFalta}.`);
    if (!p.comisionMonedaCodigo) throw new ComisionInvalidaError('Indicá la moneda de la comisión.');
    if (tipo === 'UNICA' && !p.comisionPagador) throw new ComisionInvalidaError('Indicá quién paga la comisión: el inquilino o el propietario.');
    return {
      comisionTipo: tipo,
      comisionPorcentaje: null,
      comisionMonto: p.comisionMonto,
      comisionMonedaCodigo: p.comisionMonedaCodigo,
      comisionPagador: tipo === 'UNICA' ? p.comisionPagador! : null,
    };
  }
  return {
    comisionTipo: 'NINGUNA',
    comisionPorcentaje: null,
    comisionMonto: null,
    comisionMonedaCodigo: null,
    comisionPagador: null,
  };
}

/**
 * Quién se queda con la comisión (2026-12-10, pedido del usuario): uno o
 * varios contactos, cada uno con su parte. Sin nadie cargado no se asigna.
 * Devuelve el error a mostrar, o null si está bien.
 */
export function errorBeneficiarios(lista: { contactoId: string; porcentaje: number }[]): string | null {
  if (!lista.length) return null;
  if (new Set(lista.map((b) => b.contactoId)).size !== lista.length) {
    return 'Una misma persona está dos veces entre quienes se quedan con la comisión.';
  }
  if (lista.some((b) => !(b.porcentaje > 0) || b.porcentaje > 100)) {
    return 'La parte de cada persona en la comisión tiene que estar entre 0,01 % y 100 %.';
  }
  const suma = Math.round(lista.reduce((s, b) => s + b.porcentaje, 0) * 100) / 100;
  if (suma !== 100) return `Las partes de la comisión tienen que sumar 100 % (ahora suman ${suma.toLocaleString('es-AR')} %).`;
  return null;
}

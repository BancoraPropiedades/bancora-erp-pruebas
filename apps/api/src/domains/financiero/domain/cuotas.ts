/**
 * Cuotas de un cobro programado (2026-12-02): un importe en N cuotas
 * mensuales desde un primer vencimiento. Partes iguales en centavos; lo que
 * sobra del redondeo va en la última. Si el día no existe en un mes (31 de
 * abril), vence el último día de ese mes. Función pura.
 */
export interface Cuota {
  cuota: number;
  cuotas: number;
  importe: number;
  /** YYYY-MM-DD */
  vencimiento: string;
}

export function armarCuotas(importe: number, cuotas: number, primerVencimiento: string): Cuota[] {
  if (!(importe > 0)) throw new Error('El importe tiene que ser mayor a cero.');
  if (!Number.isInteger(cuotas) || cuotas < 1 || cuotas > 36) throw new Error('Las cuotas van de 1 a 36.');
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(primerVencimiento);
  if (!m) throw new Error('Fecha de primer vencimiento inválida.');
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const centavos = Math.round(importe * 100);
  const base = Math.floor(centavos / cuotas);
  return Array.from({ length: cuotas }, (_, i) => {
    const ultimoDia = new Date(Date.UTC(anio, mes - 1 + i + 1, 0)).getUTCDate();
    const fecha = new Date(Date.UTC(anio, mes - 1 + i, Math.min(dia, ultimoDia)));
    const cent = i === cuotas - 1 ? centavos - base * (cuotas - 1) : base;
    return { cuota: i + 1, cuotas, importe: cent / 100, vencimiento: fecha.toISOString().slice(0, 10) };
  });
}

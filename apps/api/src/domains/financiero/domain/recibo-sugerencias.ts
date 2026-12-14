/**
 * Alquiler a cobrar en un mes (2026-12-14), para sugerirlo en el recibo: la
 * condición vigente ese mes menos lo que ya se cobró. Función pura.
 */
export interface CondicionDelMes {
  monto: number;
  monedaCodigo: string;
  vigenteDesde: Date;
  vigenteHasta: Date | null;
}

/** Primer y último día del mes `YYYY-MM`; sin mes válido, el de `hoy`. */
export function limitesDelMes(mes: string | undefined, hoy: Date): { desde: Date; hasta: Date } {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(mes ?? '');
  const anio = m ? Number(m[1]) : hoy.getUTCFullYear();
  const indice = m ? Number(m[2]) - 1 : hoy.getUTCMonth();
  return { desde: new Date(Date.UTC(anio, indice, 1)), hasta: new Date(Date.UTC(anio, indice + 1, 0)) };
}

export function alquilerDelMes(
  condiciones: CondicionDelMes[],
  cobrado: { importe: number; monedaCodigo: string }[],
  mes: { desde: Date; hasta: Date },
): { importe: number; monedaCodigo: string; parcial: boolean } | null {
  // Si el monto cambió a mitad de mes, vale el último que rige en ese mes.
  const vigente = condiciones
    .filter((c) => c.vigenteDesde <= mes.hasta && (!c.vigenteHasta || c.vigenteHasta >= mes.desde))
    .sort((a, b) => b.vigenteDesde.getTime() - a.vigenteDesde.getTime())[0];
  if (!vigente) return null;
  const pagado = cobrado
    .filter((c) => c.monedaCodigo === vigente.monedaCodigo)
    .reduce((s, c) => s + Math.round(c.importe * 100), 0);
  const falta = Math.round(vigente.monto * 100) - pagado;
  return falta > 0 ? { importe: falta / 100, monedaCodigo: vigente.monedaCodigo, parcial: pagado > 0 } : null;
}

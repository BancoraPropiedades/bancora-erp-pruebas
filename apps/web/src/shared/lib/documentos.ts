/**
 * DNI y CUIT (2026-12-02): las mismas reglas que la API
 * (`comercial/domain/documentos.ts`), para avisar en el formulario antes de
 * guardar. Uno no excluye al otro.
 */
const soloDigitos = (s: string) => s.replace(/\D/g, '');

export function dniValido(entrada: string): boolean {
  const d = soloDigitos(entrada);
  return d.length >= 7 && d.length <= 8;
}

const PREFIJOS_CUIT = ['20', '23', '24', '25', '26', '27', '30', '33', '34'];

export function cuitValido(entrada: string): boolean {
  const d = soloDigitos(entrada);
  if (d.length !== 11 || !PREFIJOS_CUIT.includes(d.slice(0, 2))) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const resto = 11 - (pesos.reduce((s, p, i) => s + p * Number(d[i]), 0) % 11);
  return (resto === 11 ? 0 : resto === 10 ? 9 : resto) === Number(d[10]);
}

/** "30.123.456" */
export function formatearDni(dni: string): string {
  const d = soloDigitos(dni);
  return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** "20-30123456-1" */
export function formatearCuit(cuit: string): string {
  const d = soloDigitos(cuit);
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : cuit;
}

/** Error para mostrar debajo del campo (vacío = sin error). */
export const errorDni = (v: string) =>
  v.trim() && !dniValido(v) ? 'El DNI tiene 7 u 8 números.' : '';
export const errorCuit = (v: string) =>
  v.trim() && !cuitValido(v) ? 'Revisá el CUIT: 11 números, el último es el verificador.' : '';

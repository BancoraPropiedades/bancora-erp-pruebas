/**
 * DNI y CUIT de un contacto (2026-12-02, pedido del usuario: "cargar DNI,
 * CUIT o ambos, sin que uno excluya al otro"). Funciones puras.
 *
 * El contacto sigue teniendo una identificación principal (tipo + número,
 * única) que usan el resto del sistema y la búsqueda de duplicados; se
 * deriva de lo cargado:
 * - con CUIT y (empresa o sin DNI) → CUIT;
 * - con DNI → DNI;
 * - si no, queda la que tenía (pasaporte, o "sin documentar" con el teléfono).
 */
export const soloDigitos = (s: string) => s.replace(/\D/g, '');

/** DNI: 7 u 8 dígitos (se aceptan puntos y espacios). `null` si no es válido. */
export function normalizarDni(entrada: string): string | null {
  const d = soloDigitos(entrada);
  return d.length >= 7 && d.length <= 8 ? d : null;
}

const PREFIJOS_CUIT = ['20', '23', '24', '25', '26', '27', '30', '33', '34'];

/** CUIT/CUIL: 11 dígitos, prefijo válido y dígito verificador (módulo 11). `null` si no es válido. */
export function normalizarCuit(entrada: string): string | null {
  const d = soloDigitos(entrada);
  if (d.length !== 11 || !PREFIJOS_CUIT.includes(d.slice(0, 2))) return null;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(d[i]), 0);
  const resto = 11 - (suma % 11);
  const verificador = resto === 11 ? 0 : resto === 10 ? 9 : resto;
  return verificador === Number(d[10]) ? d : null;
}

export const formatearCuit = (cuit: string) =>
  `${cuit.slice(0, 2)}-${cuit.slice(2, 10)}-${cuit.slice(10)}`;

export interface Identidad {
  tipoDocumentoCodigo: string;
  numeroDocumento: string;
}

/** Identificación principal a partir de DNI/CUIT; `null` = no hay ninguno (se conserva la anterior). */
export function identidadPrincipal(datos: {
  dni: string | null;
  cuit: string | null;
  esEmpresa: boolean;
}): Identidad | null {
  if (datos.cuit && (datos.esEmpresa || !datos.dni))
    return { tipoDocumentoCodigo: 'CUIT', numeroDocumento: datos.cuit };
  if (datos.dni) return { tipoDocumentoCodigo: 'DNI', numeroDocumento: datos.dni };
  if (datos.cuit) return { tipoDocumentoCodigo: 'CUIT', numeroDocumento: datos.cuit };
  return null;
}

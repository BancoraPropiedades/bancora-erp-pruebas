/**
 * Cumpleaños de los contactos (2026-11-18, pedido del usuario: "registrar
 * los cumpleaños para poder mandar un saludo"). Funciones puras; "hoy" es
 * la fecha de Argentina que pasa el service.
 */
export interface FechaNacimiento {
  dia: number;
  mes: number;
  anio: number | null;
}

/** Valida día/mes/año (el año es opcional). Devuelve un mensaje de error o `null`. */
export function errorFechaNacimiento(
  f: { dia?: number | null; mes?: number | null; anio?: number | null },
  anioActual: number,
): string | null {
  const { dia, mes, anio } = f;
  if (dia == null && mes == null)
    return anio == null ? null : 'Para el año hace falta también el día y el mes.';
  if (dia == null || mes == null) return 'Indicá el día y el mes del cumpleaños.';
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return 'El mes tiene que estar entre 1 y 12.';
  // Sin año, el 29 de febrero vale (se festeja el 28 en los años no bisiestos).
  const maximo = new Date(Date.UTC(anio ?? 2000, mes, 0)).getUTCDate();
  if (!Number.isInteger(dia) || dia < 1 || dia > maximo) return `Ese mes tiene ${maximo} días.`;
  if (anio != null && (!Number.isInteger(anio) || anio < 1900 || anio > anioActual))
    return 'El año no es válido.';
  return null;
}

const esBisiesto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;

/** Fecha (UTC, medianoche) del cumpleaños en un año dado; el 29/2 cae el 28/2 si el año no es bisiesto. */
function cumpleEn(f: FechaNacimiento, anio: number): Date {
  const dia = f.mes === 2 && f.dia === 29 && !esBisiesto(anio) ? 28 : f.dia;
  return new Date(Date.UTC(anio, f.mes - 1, dia));
}

export interface ProximoCumpleanos {
  /** 0 = hoy. */
  enDias: number;
  fecha: Date;
  /** Años que cumple (si se sabe el año de nacimiento). */
  cumple: number | null;
}

/** Cuándo es el próximo cumpleaños desde `hoy` (fecha UTC a medianoche). */
export function proximoCumpleanos(f: FechaNacimiento, hoy: Date): ProximoCumpleanos {
  const anioHoy = hoy.getUTCFullYear();
  let fecha = cumpleEn(f, anioHoy);
  if (fecha < hoy) fecha = cumpleEn(f, anioHoy + 1);
  const enDias = Math.round((fecha.getTime() - hoy.getTime()) / 86_400_000);
  return { enDias, fecha, cumple: f.anio ? fecha.getUTCFullYear() - f.anio : null };
}

/** El saludo con el primer nombre del contacto en lugar de {nombre}. */
export function armarSaludo(plantilla: string, nombreCompleto: string): string {
  const primerNombre = nombreCompleto.trim().split(/\s+/)[0] ?? nombreCompleto;
  return plantilla.replace(/\{nombre\}/gi, primerNombre);
}

export const SALUDO_POR_DEFECTO =
  '¡Feliz cumpleaños, {nombre}! 🎉 Te deseamos un gran día de parte de todo el equipo de Bancora Propiedades.';

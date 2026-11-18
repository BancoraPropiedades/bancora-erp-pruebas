/**
 * Cumpleaños de los contactos (2026-11-18): formato y armado del saludo
 * para WhatsApp/correo. El cálculo de "quién cumple" lo hace la API
 * (`GET /cumpleanos`); acá solo lo visual y los links.
 */
export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export interface Nacimiento {
  nacimientoDia: number | null;
  nacimientoMes: number | null;
  nacimientoAnio: number | null;
}

/** "15 de marzo" (y la edad que tiene hoy, si se sabe el año). */
export function formatCumpleanos(n: Nacimiento, hoy = new Date()): string | null {
  if (!n.nacimientoDia || !n.nacimientoMes) return null;
  const texto = `${n.nacimientoDia} de ${MESES[n.nacimientoMes - 1]}`;
  if (!n.nacimientoAnio) return texto;
  const local = new Date(hoy.getTime() - 3 * 3600_000);
  const yaCumplio =
    local.getUTCMonth() + 1 > n.nacimientoMes ||
    (local.getUTCMonth() + 1 === n.nacimientoMes && local.getUTCDate() >= n.nacimientoDia);
  const edad = local.getUTCFullYear() - n.nacimientoAnio - (yaCumplio ? 0 : 1);
  return `${texto} (${edad} años)`;
}

/** Días hasta el próximo cumpleaños (0 = hoy), en hora argentina. */
export function diasHastaCumpleanos(n: Nacimiento, hoy = new Date()): number | null {
  if (!n.nacimientoDia || !n.nacimientoMes) return null;
  const local = new Date(hoy.getTime() - 3 * 3600_000);
  const base = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const enAnio = (a: number) => {
    const bisiesto = (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
    const dia =
      n.nacimientoMes === 2 && n.nacimientoDia === 29 && !bisiesto ? 28 : n.nacimientoDia!;
    return Date.UTC(a, n.nacimientoMes! - 1, dia);
  };
  let f = enAnio(local.getUTCFullYear());
  if (f < base) f = enAnio(local.getUTCFullYear() + 1);
  return Math.round((f - base) / 86_400_000);
}

export const SALUDO_POR_DEFECTO =
  '¡Feliz cumpleaños, {nombre}! 🎉 Te deseamos un gran día de parte de todo el equipo de Bancora Propiedades.';

export function armarSaludo(plantilla: string, nombreCompleto: string): string {
  const primerNombre = nombreCompleto.trim().split(/\s+/)[0] ?? nombreCompleto;
  return plantilla.replace(/\{nombre\}/gi, primerNombre);
}

/**
 * Número para wa.me: celular argentino con 54 9 + área + número (sin el 0
 * ni el 15). Si ya viene con otro código de país, se deja como está.
 */
export function numeroWhatsApp(telefono: string | null | undefined): string | null {
  if (!telefono) return null;
  let d = telefono.replace(/\D/g, '');
  if (d.length < 8) return null;
  if (d.startsWith('54')) {
    d = d.slice(2);
    if (d.startsWith('9')) d = d.slice(1);
  } else if (telefono.trim().startsWith('+') || d.startsWith('00')) {
    return d.replace(/^00/, '');
  }
  d = d.replace(/^0/, '');
  const local = d.match(/^(\d{2,4})15(\d{6,8})$/);
  if (local && local[1]!.length + local[2]!.length === 10) d = `${local[1]}${local[2]}`;
  return d.length === 10 ? `549${d}` : null;
}

export function linkWhatsApp(telefono: string | null | undefined, texto: string): string | null {
  const numero = numeroWhatsApp(telefono);
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : null;
}

export function linkCorreo(
  email: string | null | undefined,
  asunto: string,
  texto: string,
): string | null {
  return email
    ? `mailto:${email}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`
    : null;
}

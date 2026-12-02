/**
 * Edición de los propietarios de una propiedad desde su panel (2026-12-02,
 * pedido del usuario: corregirlos rápido sin pasar por una compraventa).
 * Valida el conjunto final de titulares vigentes. Función pura.
 */
export interface FilaPropietario {
  /** Titularidad existente que se corrige; sin id, es un titular nuevo. */
  id?: string;
  contactoId: string;
  porcentaje: number;
  /** YYYY-MM-DD */
  vigenteDesde: string;
}

export function errorPropietarios(filas: FilaPropietario[], hoyISO: string): string | null {
  const contactos = new Set<string>();
  let suma = 0;
  for (const f of filas) {
    if (contactos.has(f.contactoId)) return 'Una misma persona figura dos veces como propietaria.';
    contactos.add(f.contactoId);
    if (!(f.porcentaje > 0) || f.porcentaje > 100)
      return 'Cada porcentaje tiene que estar entre 0 y 100.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.vigenteDesde))
      return 'Falta la fecha "desde" de algún propietario.';
    if (f.vigenteDesde > hoyISO) return 'La fecha "desde" no puede ser futura.';
    suma += f.porcentaje;
  }
  // Con redondeo a centésimos, para que 33,33 × 3 no falle.
  if (Math.round(suma * 100) > 10000)
    return `Los porcentajes suman ${Math.round(suma * 100) / 100}%: no pueden pasar del 100%.`;
  return null;
}

/**
 * Compraventa (2026-12-02): el porcentaje que vendieron los vendedores se
 * reparte en partes iguales entre los compradores, con dos decimales; el
 * último absorbe el redondeo para que la suma dé exacto.
 */
export function repartirPorcentaje(total: number, compradores: number): number[] {
  if (compradores < 1) return [];
  const centavos = Math.round(total * 100);
  const base = Math.floor(centavos / compradores);
  return Array.from({ length: compradores }, (_, i) => (i === compradores - 1 ? centavos - base * (compradores - 1) : base) / 100);
}

import { Prisma } from '@prisma/client';

/**
 * Normaliza para comparar sin mayúsculas ni acentos ("Lucía" = "lucia").
 * Postgres sin la extensión unaccent: se traducen a mano las vocales
 * acentuadas y la ñ.
 */
export function norm(columna: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`translate(lower(coalesce(${columna}, '')), 'áéíóúüàèìòùâêîôûñ', 'aeiouuaeiouaeioun')`;
}

export const col = (nombre: string) => Prisma.raw(nombre);

/** Lo tipeado se busca tal cual: %, _ y \ dejan de ser comodines de LIKE. */
export function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (caracter) => '\\' + caracter);
}

export function normalizarTexto(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

/**
 * Condición para encontrar una Propiedad (alias `p`) por dirección, título
 * interno, etiquetas, barrio, zona o código (2026-12-14). La comparten el
 * buscador general y el listado, para que encuentren lo mismo.
 */
export function propiedadCoincide(contiene: string): Prisma.Sql {
  return Prisma.sql`(
    ${norm(Prisma.sql`concat_ws(' ', p.direccion_calle, p.direccion_altura, p.direccion_unidad)`)} LIKE ${contiene}
    OR ${norm(col('p.titulo_interno'))} LIKE ${contiene}
    OR EXISTS (SELECT 1 FROM unnest(p.etiquetas) AS e(texto) WHERE ${norm(col('e.texto'))} LIKE ${contiene})
    OR ${norm(col('p.direccion_barrio'))} LIKE ${contiene}
    OR ${norm(col('p.direccion_zona'))} LIKE ${contiene}
    OR lower(coalesce(p.referencia_externa, '')) LIKE ${contiene}
    OR EXISTS (SELECT 1 FROM ofertas o WHERE o.propiedad_id = p.id AND lower(coalesce(o.codigo_referencia, '')) LIKE ${contiene})
  )`;
}

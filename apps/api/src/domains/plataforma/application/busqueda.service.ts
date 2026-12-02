import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';

export type GrupoBusqueda =
  'contactos' | 'propiedades' | 'consultas' | 'tareas' | 'eventos' | 'interacciones' | 'notas';

export interface ResultadoBusqueda {
  id: string;
  grupo: GrupoBusqueda;
  titulo: string;
  detalle: string;
  href: string;
}

const POR_GRUPO = 6;
const MIN_CARACTERES = 2;

/**
 * Normaliza para comparar sin mayúsculas ni acentos ("Lucía" = "lucia").
 * Postgres sin la extensión unaccent: se traducen a mano las vocales
 * acentuadas y la ñ.
 */
function norm(columna: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`translate(lower(coalesce(${columna}, '')), 'áéíóúüàèìòùâêîôûñ', 'aeiouuaeiouaeioun')`;
}
const col = (nombre: string) => Prisma.raw(nombre);

/** Lo tipeado se busca tal cual: %, _ y \ dejan de ser comodines de LIKE. */
function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (caracter) => '\\' + caracter);
}

function normalizarTexto(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/**
 * Buscador general del encabezado (2026-11-17, pedido del usuario): todo lo
 * que coincide con lo tipeado en contactos, propiedades, consultas, tareas,
 * eventos de agenda, interacciones y las notas personales propias. Hasta
 * `POR_GRUPO` por grupo, primero lo que empieza con lo buscado.
 */
@Injectable()
export class BusquedaService {
  constructor(private readonly prisma: PrismaService) {}

  async buscar(
    texto: string,
    usuarioId: string,
  ): Promise<{ q: string; resultados: ResultadoBusqueda[] }> {
    const q = normalizarTexto(texto ?? '');
    if (q.length < MIN_CARACTERES)
      throw new BadRequestException(`Escribí al menos ${MIN_CARACTERES} caracteres.`);
    const literal = escaparLike(q);
    const contiene = `%${literal}%`;
    const empieza = `${literal}%`;
    // Teléfonos y documentos: se comparan solo los dígitos (si se tipearon al menos 4).
    const digitos = texto.replace(/\D/g, '');
    const porDigitos = digitos.length >= 4 ? `%${digitos}%` : null;

    const [contactos, propiedades, consultas, tareas, eventos, interacciones, notas] =
      await Promise.all([
        this.prisma.$queryRaw<
          { id: string; nombre_completo: string; telefono: string | null; email: string | null }[]
        >`
        SELECT id, nombre_completo, telefono, email FROM contactos
        WHERE deleted_at IS NULL AND (
          ${norm(col('nombre_completo'))} LIKE ${contiene}
          OR ${norm(col('email'))} LIKE ${contiene}
          ${porDigitos ? Prisma.sql`OR regexp_replace(coalesce(telefono, ''), '\\D', '', 'g') LIKE ${porDigitos} OR regexp_replace(numero_documento, '\\D', '', 'g') LIKE ${porDigitos} OR coalesce(dni, '') LIKE ${porDigitos} OR coalesce(cuit, '') LIKE ${porDigitos}` : Prisma.empty}
        )
        ORDER BY (${norm(col('nombre_completo'))} LIKE ${empieza}) DESC, nombre_completo
        LIMIT ${POR_GRUPO}`,
        this.prisma.$queryRaw<
          {
            id: string;
            direccion_calle: string;
            direccion_altura: string;
            direccion_unidad: string | null;
            direccion_barrio: string | null;
            estado: string;
            archivada_at: Date | null;
          }[]
        >`
        SELECT p.id, p.direccion_calle, p.direccion_altura, p.direccion_unidad, p.direccion_barrio, p.estado, p.archivada_at
        FROM propiedades p
        WHERE p.deleted_at IS NULL AND (
          ${norm(Prisma.sql`p.direccion_calle || ' ' || p.direccion_altura`)} LIKE ${contiene}
          OR ${norm(col('p.direccion_barrio'))} LIKE ${contiene}
          OR ${norm(col('p.direccion_zona'))} LIKE ${contiene}
          OR EXISTS (SELECT 1 FROM ofertas o WHERE o.propiedad_id = p.id AND lower(coalesce(o.codigo_referencia, '')) LIKE ${contiene})
        )
        ORDER BY (p.archivada_at IS NOT NULL), (${norm(col('p.direccion_calle'))} LIKE ${empieza}) DESC, p.direccion_calle
        LIMIT ${POR_GRUPO}`,
        this.prisma.$queryRaw<
          {
            id: string;
            nombre_completo: string;
            observaciones: string | null;
            ubicacion: string | null;
            operacion: string | null;
            estado: string;
          }[]
        >`
        SELECT q.id, c.nombre_completo, q.observaciones, q.ubicacion_buscada AS ubicacion, o.etiqueta AS operacion, e.etiqueta AS estado
        FROM consultas q
        JOIN contactos c ON c.id = q.contacto_id
        JOIN catalogo_valores e ON e.id = q.estado_id
        LEFT JOIN catalogo_valores o ON o.id = q.operacion_buscada_id
        WHERE ${norm(col('c.nombre_completo'))} LIKE ${contiene}
          OR ${norm(col('q.observaciones'))} LIKE ${contiene}
          OR ${norm(col('q.ubicacion_buscada'))} LIKE ${contiene}
        ORDER BY (e.codigo IN ('ganada', 'perdida')), (${norm(col('c.nombre_completo'))} LIKE ${empieza}) DESC, q.created_at DESC
        LIMIT ${POR_GRUPO}`,
        this.prisma.$queryRaw<
          {
            id: string;
            titulo: string;
            estado: string;
            asignado: string;
            fecha_vencimiento: Date | null;
          }[]
        >`
        SELECT t.id, t.titulo, t.estado::text AS estado, u.nombre_completo AS asignado, t.fecha_vencimiento
        FROM tareas t JOIN usuarios u ON u.id = t.asignado_a_id
        WHERE t.archivada_at IS NULL AND (${norm(col('t.titulo'))} LIKE ${contiene} OR ${norm(col('t.descripcion'))} LIKE ${contiene})
        ORDER BY (t.estado IN ('PENDIENTE', 'EN_PROGRESO')) DESC, (${norm(col('t.titulo'))} LIKE ${empieza}) DESC, t.created_at DESC
        LIMIT ${POR_GRUPO}`,
        this.prisma.$queryRaw<{ id: string; titulo: string; fecha_hora: Date; tipo: string }[]>`
        SELECT e.id, e.titulo, e.fecha_hora, t.etiqueta AS tipo
        FROM eventos_agenda e JOIN catalogo_valores t ON t.id = e.tipo_evento_id
        WHERE ${norm(col('e.titulo'))} LIKE ${contiene} OR ${norm(col('e.descripcion'))} LIKE ${contiene}
        ORDER BY (e.fecha_hora >= now()) DESC, abs(extract(epoch FROM (e.fecha_hora - now())))
        LIMIT ${POR_GRUPO}`,
        this.prisma.$queryRaw<
          {
            id: string;
            contacto_id: string;
            resumen: string;
            tipo: string;
            nombre_completo: string;
            fecha: Date;
          }[]
        >`
        SELECT i.id, i.contacto_id, i.resumen, i.tipo::text AS tipo, c.nombre_completo, i.fecha
        FROM interacciones i JOIN contactos c ON c.id = i.contacto_id
        WHERE ${norm(col('i.resumen'))} LIKE ${contiene}
        ORDER BY i.fecha DESC
        LIMIT ${POR_GRUPO}`,
        // Notas personales: solo las propias (son privadas).
        this.prisma.$queryRaw<{ id: string; titulo: string | null; contenido: string | null }[]>`
        SELECT n.id, n.titulo, n.contenido FROM notas_personales n
        WHERE n.autor_id = ${usuarioId}::uuid AND n.archivada_at IS NULL AND (
          ${norm(col('n.titulo'))} LIKE ${contiene}
          OR ${norm(col('n.contenido'))} LIKE ${contiene}
          OR (jsonb_typeof(n.items) = 'array' AND EXISTS (SELECT 1 FROM jsonb_array_elements(n.items) it WHERE ${norm(Prisma.sql`it->>'texto'`)} LIKE ${contiene}))
        )
        ORDER BY n.updated_at DESC
        LIMIT ${POR_GRUPO}`,
      ]);

    const recortar = (t: string, n = 70) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
    const fecha = (d: Date) =>
      d.toLocaleDateString('es-AR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'America/Argentina/Buenos_Aires',
      });
    const ESTADO_TAREA: Record<string, string> = {
      PENDIENTE: 'Pendiente',
      EN_PROGRESO: 'En progreso',
      COMPLETADA: 'Completada',
      CANCELADA: 'Cancelada',
    };
    const ESTADO_PROPIEDAD: Record<string, string> = {
      DISPONIBLE: 'Disponible',
      RESERVADA: 'Reservada',
      ALQUILADA: 'Alquilada',
      VENDIDA: 'Vendida',
      RETIRADA: 'Retirada',
    };
    const TIPO_INTERACCION: Record<string, string> = {
      LLAMADA: 'Llamada',
      WHATSAPP: 'WhatsApp',
      CORREO: 'Correo',
      VISITA: 'Visita',
      REUNION: 'Reunión',
      OTRO: 'Interacción',
    };

    const resultados: ResultadoBusqueda[] = [
      ...contactos.map((c) => ({
        id: c.id,
        grupo: 'contactos' as const,
        titulo: c.nombre_completo,
        detalle: [c.telefono, c.email].filter(Boolean).join(' · ') || 'Contacto',
        href: `/comercial/contactos/${c.id}`,
      })),
      ...propiedades.map((p) => ({
        id: p.id,
        grupo: 'propiedades' as const,
        titulo: `${p.direccion_calle} ${p.direccion_altura}${p.direccion_unidad ? `, ${p.direccion_unidad}` : ''}`,
        detalle: [
          p.direccion_barrio,
          ESTADO_PROPIEDAD[p.estado] ?? p.estado,
          p.archivada_at ? 'Archivada' : null,
        ]
          .filter(Boolean)
          .join(' · '),
        href: `/propiedades/${p.id}`,
      })),
      ...consultas.map((q) => ({
        id: q.id,
        grupo: 'consultas' as const,
        titulo: `Consulta: ${q.nombre_completo}`,
        detalle: [
          q.operacion,
          q.estado,
          q.ubicacion,
          q.observaciones ? recortar(q.observaciones, 50) : null,
        ]
          .filter(Boolean)
          .join(' · '),
        href: `/comercial/consultas/${q.id}`,
      })),
      ...tareas.map((t) => ({
        id: t.id,
        grupo: 'tareas' as const,
        titulo: t.titulo,
        detalle: [
          t.asignado,
          ESTADO_TAREA[t.estado] ?? t.estado,
          t.fecha_vencimiento
            ? `vence ${fecha(new Date(t.fecha_vencimiento.getTime() + 12 * 3600_000))}`
            : null,
        ]
          .filter(Boolean)
          .join(' · '),
        href: '/productividad/tareas?persona=todos&estado=todas',
      })),
      ...eventos.map((e) => ({
        id: e.id,
        grupo: 'eventos' as const,
        titulo: e.titulo,
        detalle: `${e.tipo} · ${fecha(e.fecha_hora)}`,
        href: '/productividad/agenda',
      })),
      ...interacciones.map((i) => ({
        id: i.id,
        grupo: 'interacciones' as const,
        titulo: recortar(i.resumen),
        detalle: `${TIPO_INTERACCION[i.tipo] ?? 'Interacción'} con ${i.nombre_completo} · ${fecha(i.fecha)}`,
        href: `/comercial/contactos/${i.contacto_id}`,
      })),
      ...notas.map((n) => ({
        id: n.id,
        grupo: 'notas' as const,
        titulo: n.titulo || recortar(n.contenido?.split('\n')[0] ?? 'Nota'),
        detalle: 'Nota personal',
        href: '/productividad/notas',
      })),
    ];
    return { q: texto.trim(), resultados };
  }
}

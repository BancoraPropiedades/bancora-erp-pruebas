import type { FeedAtributo, FeedFoto, FeedPropiedad } from '@infrastructure/feed-glassprop/glassprop-feed.client';
import { FEED_SITIO } from '@infrastructure/feed-glassprop/glassprop-feed.client';

/**
 * Traducción de una propiedad del feed web (Glassprop) al modelo de Bancora
 * (2026-10-01). Funciones puras: no tocan la base ni la red.
 */

/** Prefijo de `Propiedad.referenciaExterna` para lo importado del feed. */
export const PREFIJO_REFERENCIA = 'glassprop:';
/** Las fotos importadas se nombran así: permite saber cuáles ya se trajeron. */
export const nombreFotoFeed = (foto: FeedFoto) => `glassprop-${foto.id}.webp`;

const TIPOS: Record<string, string> = {
  casa: 'casa',
  departamento: 'departamento',
  terreno: 'terreno',
  local: 'local_comercial',
  oficina: 'oficina',
  ph: 'ph',
};

/** Atributos numéricos/medidas del feed (por id) → campos de Propiedad. */
const ATRIBUTO = {
  ambientes: 1,
  dormitorios: 2,
  banos: 3,
  cocheras: 4,
  m2Cubiertos: 15,
  m2Totales: 18,
  unidadMedida: 22,
  expensas: 23,
  antiguedad: 12,
} as const;

/** Booleanos del feed → códigos del catálogo `caracteristica_propiedad`. */
const CARACTERISTICAS: Record<number, string> = {
  53: 'amoblado',
  68: 'acepta_mascotas',
  73: 'pileta',
  58: 'parrilla',
  33: 'balcon',
  46: 'patio',
  54: 'calefaccion',
  79: 'calefaccion',
  199: 'calefaccion',
  201: 'calefaccion',
  211: 'seguridad_24hs',
  121: 'cochera_cubierta',
};

/** Leyenda legal que el feed agrega al final de cada descripción: no es parte del aviso. */
const LEYENDA_LEGAL = /Todas las operaciones inmobiliarias son objeto de intermediaci[oó]n[\s\S]*$/i;

export interface OfertaMapeada {
  operacionCodigo: 'venta' | 'alquiler';
  precio: number;
  monedaCodigo: string;
  vigenteDesde: Date;
  codigoReferencia: string | null;
  condicionesComerciales: string | null;
  linkPublicacion: string;
}

export interface PropiedadMapeada {
  referenciaExterna: string;
  titulo: string;
  tipoPropiedadCodigo: string;
  datos: {
    direccionCalle: string;
    direccionAltura: string;
    direccionUnidad: string | null;
    direccionBarrio: string | null;
    direccionZona: string | null;
    ambientes: number | null;
    dormitorios: number | null;
    banos: number | null;
    cocheras: number | null;
    m2Cubiertos: number | null;
    m2Totales: number | null;
    expensasMonto: number | null;
    servicios: string | null;
    descripcion: string | null;
    notasInternas: string;
    latitud: number | null;
    longitud: number | null;
  };
  expensasMonedaCodigo: string | null;
  ofertas: OfertaMapeada[];
  caracteristicasCodigos: string[];
  /** Portada primero, después en el orden del feed. */
  fotos: FeedFoto[];
}

function numero(valor: string | undefined): number | null {
  if (valor === undefined || valor.trim() === '') return null;
  const n = Number(valor.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function entero(valor: string | undefined): number | null {
  const n = numero(valor);
  return n === null || n < 0 ? null : Math.round(n);
}

export function mapearPropiedadFeed(feed: FeedPropiedad, atributos: Map<number, FeedAtributo>, fecha: Date): PropiedadMapeada {
  const tipo = TIPOS[(feed.property_type?.nameType ?? '').trim().toLowerCase()];
  if (!tipo) throw new Error(`Tipo de propiedad del feed no reconocido: "${feed.property_type?.nameType ?? '—'}".`);

  const valores = new Map(feed.property_attribute_value.map((a) => [a.idAttribute, a.value]));
  const escalaSuperficie = (valores.get(ATRIBUTO.unidadMedida) ?? '').toUpperCase() === 'HA' ? 10_000 : 1;
  const superficie = (id: number) => {
    const n = numero(valores.get(id));
    return n === null ? null : Math.round(n * escalaSuperficie * 100) / 100;
  };

  // Servicios = booleanos del grupo "Servicios"; amenities sin equivalente en el catálogo van a las notas.
  const servicios: string[] = [];
  const otros: string[] = [];
  const caracteristicas = new Set<string>();
  const detalles: string[] = [];
  for (const [id, valor] of valores) {
    const def = atributos.get(id);
    if (!def) continue;
    if (def.typeAttribute === 'boolean') {
      if (valor !== '1') continue;
      if (CARACTERISTICAS[id]) caracteristicas.add(CARACTERISTICAS[id]);
      else if (def.attribute_group?.nameAttributeGroup === 'Servicios') servicios.push(def.nameAttribute);
      else otros.push(def.nameAttribute);
    } else if (def.typeAttribute === 'enum' && id !== ATRIBUTO.unidadMedida) {
      detalles.push(`${def.nameAttribute}: ${valor.trim()}`);
    } else if (id === ATRIBUTO.antiguedad) {
      detalles.push(`Antigüedad: ${valor === '-1' ? 'a estrenar' : `${valor} años`}`);
    } else if (def.typeAttribute === 'unit' && ![ATRIBUTO.m2Cubiertos, ATRIBUTO.m2Totales].includes(id as 15 | 18)) {
      detalles.push(`${def.nameAttribute}: ${valor}`);
    } else if (def.typeAttribute === 'number' && ![ATRIBUTO.ambientes, ATRIBUTO.dormitorios, ATRIBUTO.banos, ATRIBUTO.cocheras].includes(id as 1 | 2 | 3 | 4)) {
      detalles.push(`${def.nameAttribute}: ${valor}`);
    }
  }

  const titulo = (feed.street ? `${feed.street} ${feed.number ?? ''}` : (feed.fake_address || feed.address || feed.publication_title || `Propiedad ${feed.id}`)).trim();
  const fechaTexto = fecha.toISOString().slice(0, 10);
  const notas = [
    `Importada del feed web el ${fechaTexto} (Glassprop #${feed.id}${feed.referenceCode ? `, ref. ${feed.referenceCode}` : ''}).`,
    feed.isFakeAddress || !feed.street ? 'Dirección exacta pendiente: el feed publica una dirección aproximada.' : null,
    detalles.length ? detalles.join(' · ') : null,
    otros.length ? `Otros: ${otros.join(', ')}.` : null,
  ]
    .filter(Boolean)
    .join('\n');

  // El feed publica direcciones aproximadas del tipo "Mitre al 1000": la parte "al 1000" es la altura.
  const aproximada = !feed.street ? /^(.+?)\s+(al\s+\d+)$/i.exec(titulo) : null;

  const linkPublicacion = `${FEED_SITIO}/property/${feed.id}`;
  const ofertas = feed.property_operation
    .map((op): OfertaMapeada | null => {
      const operacion = op.codType === 'V' ? 'venta' : op.codType === 'A' ? 'alquiler' : null;
      const precio = numero(op.price);
      if (!operacion || precio === null) return null;
      return {
        operacionCodigo: operacion,
        precio,
        monedaCodigo: op.codCurrency === 'USD' ? 'USD' : 'ARS',
        vigenteDesde: new Date(op.from ?? feed.created_at),
        codigoReferencia: feed.referenceCode,
        condicionesComerciales: feed.showPriceOnWeb ? null : 'Precio no publicado en la web.',
        linkPublicacion,
      };
    })
    .filter((o): o is OfertaMapeada => o !== null);

  const expensas = numero(valores.get(ATRIBUTO.expensas));
  const fotosOrdenadas = [...feed.asset].sort((a, b) => a.order - b.order);
  const fotos = [...feed.main_asset, ...fotosOrdenadas.filter((f) => !feed.main_asset.some((m) => m.id === f.id))];

  return {
    referenciaExterna: `${PREFIJO_REFERENCIA}${feed.id}`,
    titulo,
    tipoPropiedadCodigo: tipo,
    datos: {
      direccionCalle: (aproximada ? aproximada[1]! : titulo).slice(0, 200),
      direccionAltura: feed.street && feed.number ? String(feed.number) : aproximada ? aproximada[2]!.toLowerCase() : 's/n',
      direccionUnidad: [feed.floor, feed.apartment].filter(Boolean).join(' ') || null,
      direccionBarrio: feed.neighborhood?.trim() || null,
      direccionZona: feed.city?.trim() || null,
      ambientes: entero(valores.get(ATRIBUTO.ambientes)),
      dormitorios: entero(valores.get(ATRIBUTO.dormitorios)),
      banos: entero(valores.get(ATRIBUTO.banos)),
      cocheras: entero(valores.get(ATRIBUTO.cocheras)),
      m2Cubiertos: superficie(ATRIBUTO.m2Cubiertos),
      m2Totales: superficie(ATRIBUTO.m2Totales),
      expensasMonto: expensas,
      servicios: servicios.length ? servicios.join(', ') : null,
      descripcion: feed.desProperty?.replace(LEYENDA_LEGAL, '').trim() || null,
      notasInternas: notas,
      latitud: feed.lat ?? null,
      longitud: feed.lng ?? null,
    },
    expensasMonedaCodigo: expensas !== null ? 'ARS' : null,
    ofertas,
    caracteristicasCodigos: [...caracteristicas],
    fotos,
  };
}

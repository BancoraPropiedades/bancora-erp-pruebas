import { Injectable } from '@nestjs/common';

/**
 * Cliente del feed público de propiedades de Bancora (feed.bancorapropiedades.com.ar),
 * que publica la plataforma Glassprop (2026-10-01). Es la misma API que usa el
 * sitio público: solo lectura, sin credenciales — el tenant se resuelve por el
 * origen del sitio.
 */
export const GLASSPROP_FEED_CLIENT = Symbol('GLASSPROP_FEED_CLIENT');

export const FEED_SITIO = 'https://feed.bancorapropiedades.com.ar';
const API = 'https://api.glassprop.com/api';
const CDN = 'https://glassprop.nyc3.cdn.digitaloceanspaces.com';

export interface FeedAtributoValor {
  idAttribute: number;
  value: string;
}

export interface FeedFoto {
  id: number;
  path: string;
  order: number;
}

export interface FeedOperacion {
  codType: string; // "V" venta | "A" alquiler
  price: string;
  codCurrency: string;
  from: string | null;
}

export interface FeedPropiedad {
  id: number;
  fake_address: string | null;
  address: string | null;
  street: string | null;
  number: string | null;
  floor: string | null;
  apartment: string | null;
  neighborhood: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  isFakeAddress: number;
  showPriceOnWeb: number;
  desProperty: string | null;
  publication_title: string | null;
  referenceCode: string | null;
  created_at: string;
  property_type: { nameType: string } | null;
  property_operation: FeedOperacion[];
  property_attribute_value: FeedAtributoValor[];
  main_asset: FeedFoto[];
  asset: FeedFoto[];
}

export interface FeedAtributo {
  id: number;
  codAttribute: string;
  nameAttribute: string;
  typeAttribute: string;
  attribute_group?: { nameAttributeGroup?: string } | null;
}

export interface GlasspropFeedClient {
  propiedadesPublicadas(): Promise<FeedPropiedad[]>;
  atributos(): Promise<FeedAtributo[]>;
  descargarFoto(path: string): Promise<Buffer>;
}

@Injectable()
export class HttpGlasspropFeedClient implements GlasspropFeedClient {
  private async json<T>(url: string): Promise<T> {
    const res = await fetch(url, {
      headers: { Origin: FEED_SITIO, Referer: `${FEED_SITIO}/`, Accept: 'application/json' },
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`El feed respondió HTTP ${res.status} para ${new URL(url).pathname}.`);
    return (await res.json()) as T;
  }

  async propiedadesPublicadas(): Promise<FeedPropiedad[]> {
    const relaciones = encodeURIComponent('asset,mainAsset,propertyAttributeValue,propertyOperation,propertyType');
    const datos = await this.json<{ properties: FeedPropiedad[] }>(`${API}/properties?with=${relaciones}&limit=-1&status=1`);
    return datos.properties ?? [];
  }

  async atributos(): Promise<FeedAtributo[]> {
    const datos = await this.json<FeedAtributo[] | { attributes?: FeedAtributo[]; data?: FeedAtributo[] }>(
      `${API}/attributes?with=attributeGroup&limit=-1`,
    );
    return Array.isArray(datos) ? datos : (datos.attributes ?? datos.data ?? []);
  }

  async descargarFoto(path: string): Promise<Buffer> {
    const res = await fetch(`${CDN}${path}`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`No se pudo descargar la foto (HTTP ${res.status}).`);
    return Buffer.from(await res.arrayBuffer());
  }
}

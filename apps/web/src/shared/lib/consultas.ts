import type { Consulta } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';

/** "Venta · Melipal · hasta USD 180.000" — lo que busca una consulta, en una línea. */
export function resumenBusqueda(
  c: Pick<
    Consulta,
    'operacionBuscada' | 'ubicacionBuscada' | 'presupuestoMonto' | 'presupuestoMoneda'
  >,
): string {
  return [
    c.operacionBuscada?.etiqueta,
    c.ubicacionBuscada,
    c.presupuestoMonto
      ? `hasta ${formatMonto(c.presupuestoMonto, c.presupuestoMoneda?.codigo)}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Etapas en las que la consulta sigue viva (mismo criterio que la API). */
export const ESTADOS_CONSULTA_CERRADOS = new Set(['ganada', 'perdida']);

/**
 * Tipos de operación de una consulta (2026-11-24, catálogo `operacion_buscada`).
 * Los dos últimos son "captación": la persona ofrece su propiedad.
 */
export type TipoOperacion =
  'compra' | 'alquiler_permanente' | 'alquiler_temporario' | 'venta' | 'poner_alquiler';

export interface InfoTipoOperacion {
  codigo: TipoOperacion;
  /** Para el botón del formulario. */
  boton: string;
  /** Para los filtros y accesos: quiénes son. */
  plural: string;
  variante: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  /** Ofrece una propiedad (vender / poner en alquiler) en vez de buscar una. */
  captacion: boolean;
  /** Operación de las ofertas que le pueden interesar (si busca). */
  ofertaOperacion: 'venta' | 'alquiler' | null;
  moneda: 'USD' | 'ARS';
  /** Palabras con las que se lo encuentra en el buscador. */
  palabras: string[];
}

export const TIPOS_OPERACION: InfoTipoOperacion[] = [
  {
    codigo: 'compra',
    boton: 'Comprar',
    plural: 'Compradores',
    variante: 'info',
    captacion: false,
    ofertaOperacion: 'venta',
    moneda: 'USD',
    palabras: ['compra', 'comprar', 'comprador', 'compradores'],
  },
  {
    codigo: 'alquiler_permanente',
    boton: 'Alquilar (permanente)',
    plural: 'Buscan alquiler permanente',
    variante: 'success',
    captacion: false,
    ofertaOperacion: 'alquiler',
    moneda: 'ARS',
    palabras: ['alquiler', 'alquilar', 'permanente', 'inquilino', 'inquilinos'],
  },
  {
    codigo: 'alquiler_temporario',
    boton: 'Alquilar (temporario)',
    plural: 'Buscan alquiler temporario',
    variante: 'neutral',
    captacion: false,
    ofertaOperacion: 'alquiler',
    moneda: 'ARS',
    palabras: ['alquiler', 'temporario', 'temporada', 'turistico', 'turista'],
  },
  {
    codigo: 'venta',
    boton: 'Vender su propiedad',
    plural: 'Quieren vender',
    variante: 'warning',
    captacion: true,
    ofertaOperacion: null,
    moneda: 'USD',
    palabras: ['venta', 'vender', 'vendedor', 'vendedores', 'captacion'],
  },
  {
    codigo: 'poner_alquiler',
    boton: 'Poner en alquiler',
    plural: 'Ofrecen para alquilar',
    variante: 'warning',
    captacion: true,
    ofertaOperacion: null,
    moneda: 'ARS',
    palabras: ['poner en alquiler', 'propietario', 'propietarios', 'captacion', 'alquiler'],
  },
];

export const infoTipoOperacion = (codigo: string | null | undefined) =>
  TIPOS_OPERACION.find((t) => t.codigo === codigo);

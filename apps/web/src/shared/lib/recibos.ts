import type { BadgeVariant } from '@/shared/ui';
import type { EstadoRecibo, Recibo, ReciboItem } from './api/types';
import { formatDia, formatMontoExacto } from './format';
import { nombrePeriodo } from './liquidaciones';

export const ESTADO_RECIBO: Record<EstadoRecibo, { etiqueta: string; variante: BadgeVariant }> = {
  BORRADOR: { etiqueta: 'Borrador', variante: 'neutral' },
  EMITIDO: { etiqueta: 'Emitido, sin cobrar', variante: 'warning' },
  COBRADO: { etiqueta: 'Cobrado', variante: 'success' },
  ANULADO: { etiqueta: 'Anulado', variante: 'danger' },
};

/** La comisión y el depósito no van a la liquidación del propietario; el resto sí. */
export const seRindeAlPropietario = (conceptoCodigo: string) =>
  !['comision', 'deposito_garantia'].includes(conceptoCodigo);

export const numeroRecibo = (numero: number | null) =>
  numero === null ? 'Borrador' : `N.º ${String(numero).padStart(6, '0')}`;

export const direccionRecibo = (p: Recibo['propiedad']) =>
  p ? [`${p.direccionCalle} ${p.direccionAltura}`, p.direccionUnidad].filter(Boolean).join(', ') : null;

/** "Canon de alquiler, noviembre de 2026"; una cuota ya dice cuál es. */
export const detalleItem = (i: Pick<ReciboItem, 'descripcion' | 'periodo' | 'concepto'>) =>
  `${i.descripcion ?? i.concepto.etiqueta}, ${nombrePeriodo(i.periodo).toLowerCase()}`;

/** Como va en el comprobante: "Otro: copia de llaves", sin repetir el concepto si la descripción ya lo dice. */
export const conceptoItem = (i: Pick<ReciboItem, 'descripcion' | 'concepto'>) =>
  i.descripcion?.startsWith(i.concepto.etiqueta)
    ? i.descripcion
    : [i.concepto.etiqueta, i.descripcion].filter(Boolean).join(': ');

export const documentoPagador = ({ contacto }: Pick<Recibo, 'contacto'>) =>
  contacto?.cuit ? `CUIT ${contacto.cuit}` : contacto?.dni ? `DNI ${contacto.dni}` : null;

/** Para pegar en WhatsApp. */
export function textoRecibo(r: Recibo): string {
  const m = r.moneda.codigo;
  const direccion = direccionRecibo(r.propiedad);
  return [
    `Recibo ${numeroRecibo(r.numero)} - Bancora Propiedades`,
    ...(r.estado === 'ANULADO' ? ['ANULADO'] : []),
    `Fecha: ${formatDia(r.fecha)}`,
    `Paga: ${r.pagadorNombre}`,
    ...(direccion ? [`Propiedad: ${direccion}`] : []),
    '',
    ...r.items.map((i) => `• ${detalleItem(i)}: ${formatMontoExacto(i.importe, m)}`),
    '',
    `Total: ${formatMontoExacto(r.total, m)}`,
    ...(r.estado === 'COBRADO'
      ? [`Pagado el ${formatDia(r.fechaCobro)}${r.metodoPago ? ` (${r.metodoPago.etiqueta.toLowerCase()})` : ''}`]
      : []),
    ...(r.estado === 'EMITIDO' ? ['Pendiente de pago'] : []),
    ...(r.observaciones ? ['', r.observaciones] : []),
    '',
    'Documento no válido como factura.',
  ].join('\n');
}

import type { jsPDF } from 'jspdf';
import type { Recibo } from './api/types';
import { formatDia, formatFecha, formatMontoExacto } from './format';
import { archivoPdf, hojaPdf, nombreArchivo, type LogoPdf } from './hoja-pdf';
import { nombrePeriodo } from './liquidaciones';
import { conceptoItem, direccionRecibo, documentoPagador, numeroRecibo } from './recibos';

export const nombreArchivoRecibo = (r: Recibo) =>
  nombreArchivo(`Recibo ${r.numero === null ? 'borrador' : String(r.numero).padStart(6, '0')} - ${r.pagadorNombre}`);

/** El recibo como archivo PDF (2026-12-14): lo mismo que la hoja de la pantalla. */
export function dibujarRecibo(doc: jsPDF, r: Recibo, logo: LogoPdf | null): jsPDF {
  const m = r.moneda.codigo;
  const hoja = hojaPdf(doc, logo);
  const direccion = direccionRecibo(r.propiedad);
  const cobrado = r.estado === 'COBRADO';

  hoja.encabezado('Recibo', [
    r.numero === null ? 'Sin número todavía' : numeroRecibo(r.numero),
    formatDia(r.fecha),
  ]);
  hoja.datos([
    { titulo: cobrado ? 'Recibimos de' : 'Paga', valor: r.pagadorNombre, extra: documentoPagador(r) },
    ...(direccion ? [{ titulo: 'Propiedad', valor: direccion }] : []),
    {
      titulo: 'Pago',
      valor: cobrado ? [r.metodoPago?.etiqueta, formatDia(r.fechaCobro)].filter(Boolean).join(', ') : 'Pendiente',
    },
  ]);
  hoja.tabla(
    [
      { titulo: 'Concepto', x: 0, ancho: 87 },
      { titulo: 'Mes', x: 92, ancho: 40 },
      { titulo: 'Importe', x: 174, ancho: 40, derecha: true },
    ],
    r.items.map((i) => [conceptoItem(i), nombrePeriodo(i.periodo), formatMontoExacto(i.importe, m)]),
  );
  hoja.totales([], ['Total', formatMontoExacto(r.total, m)]);
  if (r.observaciones) hoja.parrafo(r.observaciones);
  if (r.estado === 'ANULADO')
    hoja.parrafo(`Anulado el ${formatFecha(r.anuladoAt)}: ${r.motivoAnulacion}`, { color: '#b5533c' });
  return hoja.cerrar(
    ['Bancora Propiedades · San Carlos de Bariloche · Documento no válido como factura'],
    r.estado === 'ANULADO' || r.estado === 'BORRADOR' ? r.estado : null,
    `Recibo ${numeroRecibo(r.numero)}`,
  );
}

export const archivoRecibo = (r: Recibo) =>
  archivoPdf(nombreArchivoRecibo(r), (doc, logo) => dibujarRecibo(doc, r, logo));

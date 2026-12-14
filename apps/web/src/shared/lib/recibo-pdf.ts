import type { jsPDF } from 'jspdf';
import type { Recibo } from './api/types';
import { formatDia, formatMontoExacto } from './format';
import { nombrePeriodo } from './liquidaciones';
import { conceptoItem, direccionRecibo, documentoPagador, numeroRecibo } from './recibos';

/**
 * El recibo como archivo PDF (2026-12-14), para mandarlo por WhatsApp o mail
 * sin pasar por el diálogo de impresión. Repite la hoja de la pantalla en A4,
 * con texto real (se puede buscar y copiar) y no como imagen.
 */
const ANCHO = 210;
const MARGEN = 18;
const DERECHA = ANCHO - MARGEN;
/** Debajo de esto va el pie. */
const FONDO = 268;
const TINTA = '#2e2e2e';
const GRIS = '#6b6b6b';

export interface LogoPdf {
  /** PNG en data URL. */
  datos: string;
  /** Ancho sobre alto. */
  proporcion: number;
}

/** Las fuentes propias del PDF no tienen emojis ni comillas tipográficas: un texto pegado con ellos saldría ilegible. */
const legible = (texto: string) =>
  texto
    .normalize('NFC')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\u2022/g, '·')
    .replace(/\u2026/g, '...')
    .replace(/\t/g, ' ')
    .replace(/[^\n\x20-\x7e\xa0-\xff]/g, '');

export const nombreArchivoRecibo = (r: Recibo) =>
  `Recibo ${r.numero === null ? 'borrador' : String(r.numero).padStart(6, '0')} - ${r.pagadorNombre}`
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
    .replace(/[ .]+$/, '') + '.pdf';

export function dibujarRecibo(doc: jsPDF, r: Recibo, logo: LogoPdf | null): jsPDF {
  const m = r.moneda.codigo;
  let y = MARGEN;

  const estilo = (tamano: number, peso: 'normal' | 'bold' = 'normal', color = TINTA) =>
    doc.setFont('helvetica', peso).setFontSize(tamano).setTextColor(color);
  const linea = (alto: number, color: string, grosor = 0.2) =>
    doc.setDrawColor(color).setLineWidth(grosor).line(MARGEN, alto, DERECHA, alto);
  const partir = (texto: string, ancho: number) => doc.splitTextToSize(legible(texto), ancho) as string[];
  const lugar = (alto: number) => {
    if (y + alto <= FONDO) return false;
    doc.addPage();
    y = MARGEN;
    return true;
  };

  // Encabezado
  if (logo) doc.addImage(logo.datos, 'PNG', MARGEN, y, 16 * logo.proporcion, 16);
  else {
    estilo(16, 'bold');
    doc.text('Bancora Propiedades', MARGEN, y + 9);
  }
  estilo(17, 'bold');
  doc.text('Recibo', DERECHA, y + 5, { align: 'right' });
  estilo(10, 'normal', GRIS);
  doc.text(r.numero === null ? 'Sin número todavía' : numeroRecibo(r.numero), DERECHA, y + 11, { align: 'right' });
  doc.text(formatDia(r.fecha), DERECHA, y + 16, { align: 'right' });
  y += 22;
  linea(y, '#dca13b', 0.6);
  y += 8;

  // Quién, qué propiedad y cómo se pagó
  const direccion = direccionRecibo(r.propiedad);
  const datos: [string, string, string | null][] = [
    [r.estado === 'COBRADO' ? 'RECIBIMOS DE' : 'PAGA', r.pagadorNombre, documentoPagador(r)],
    ...(direccion ? [['PROPIEDAD', direccion, null] as [string, string, null]] : []),
    [
      'PAGO',
      r.estado === 'COBRADO' ? [r.metodoPago?.etiqueta, formatDia(r.fechaCobro)].filter(Boolean).join(', ') : 'Pendiente',
      null,
    ],
  ];
  const columna = (DERECHA - MARGEN) / 3;
  let masAlto = 0;
  datos.forEach(([titulo, valor, extra], i) => {
    const x = MARGEN + columna * i;
    estilo(7.5, 'normal', '#8a8a8a');
    doc.text(titulo, x, y);
    estilo(10.5, 'bold');
    const lineas = partir(valor, columna - 4);
    doc.text(lineas, x, y + 5);
    let alto = 5 + lineas.length * 4.6;
    if (extra) {
      estilo(9, 'normal', GRIS);
      doc.text(extra, x, y + alto);
      alto += 4.6;
    }
    masAlto = Math.max(masAlto, alto);
  });
  y += masAlto + 5;

  // Conceptos
  const COL_MES = MARGEN + 92;
  const titulos = () => {
    estilo(8, 'bold', GRIS);
    doc.text('CONCEPTO', MARGEN, y);
    doc.text('MES', COL_MES, y);
    doc.text('IMPORTE', DERECHA, y, { align: 'right' });
    y += 2.5;
    linea(y, '#cfcac0');
    y += 5.5;
  };
  titulos();
  for (const i of r.items) {
    estilo(10);
    const lineas = partir(conceptoItem(i), COL_MES - MARGEN - 5);
    const alto = lineas.length * 4.6 + 3.5;
    if (lugar(alto)) {
      titulos();
      estilo(10);
    }
    doc.text(lineas, MARGEN, y);
    doc.text(nombrePeriodo(i.periodo), COL_MES, y);
    doc.text(formatMontoExacto(i.importe, m), DERECHA, y, { align: 'right' });
    y += alto;
    linea(y - 4.5, '#ece9e2');
  }

  // Total
  lugar(18);
  y += 5;
  doc.setDrawColor(TINTA).setLineWidth(0.5).line(MARGEN + 60, y, DERECHA, y);
  y += 7;
  estilo(13, 'bold');
  doc.text('Total', MARGEN + 60, y);
  doc.text(formatMontoExacto(r.total, m), DERECHA, y, { align: 'right' });
  y += 10;

  // Textos libres: renglón por renglón, por si cruzan de hoja
  const parrafo = (texto: string, color = TINTA) => {
    for (const l of partir(texto, DERECHA - MARGEN)) {
      lugar(5);
      estilo(10, 'normal', color);
      doc.text(l, MARGEN, y);
      y += 4.8;
    }
    y += 3;
  };
  if (r.observaciones) parrafo(r.observaciones);
  if (r.estado === 'ANULADO') parrafo(`Anulado el ${formatDia(r.anuladoAt)}: ${r.motivoAnulacion}`, '#b5533c');

  // Pie y marca de agua, en todas las hojas
  const hojas = doc.getNumberOfPages();
  for (let h = 1; h <= hojas; h++) {
    doc.setPage(h);
    if (r.estado === 'ANULADO' || r.estado === 'BORRADOR') {
      // Va encima del texto: transparente para que se siga leyendo.
      estilo(72, 'bold', '#e3b5aa');
      doc.saveGraphicsState();
      doc.setGState(doc.GState({ opacity: 0.45 }));
      doc.text(r.estado, ANCHO / 2 + 10, 175, { align: 'center', angle: 24 });
      doc.restoreGraphicsState();
    }
    linea(276, '#ece9e2');
    estilo(8.5, 'normal', '#8a8a8a');
    doc.text('Bancora Propiedades · San Carlos de Bariloche · Documento no válido como factura', MARGEN, 281);
    if (hojas > 1) doc.text(`Hoja ${h} de ${hojas}`, DERECHA, 281, { align: 'right' });
  }
  doc.setProperties({ title: `Recibo ${numeroRecibo(r.numero)}`, author: 'Bancora Propiedades' });
  return doc;
}

/** El logo es un SVG y el PDF necesita una imagen: se dibuja grande para que salga nítido impreso. */
async function cargarLogo(): Promise<LogoPdf | null> {
  try {
    const img = new Image();
    img.src = '/brand/logo-ink.svg';
    await img.decode();
    const proporcion = 447.79 / 108.95;
    const lienzo = document.createElement('canvas');
    lienzo.height = 300;
    lienzo.width = Math.round(300 * proporcion);
    lienzo.getContext('2d')!.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return { datos: lienzo.toDataURL('image/png'), proporcion };
  } catch {
    // Sin logo el recibo sirve igual: va el nombre en texto.
    return null;
  }
}

export async function archivoRecibo(r: Recibo): Promise<File> {
  // La librería pesa: se baja recién al pedir el PDF.
  const [{ jsPDF: Pdf }, logo] = await Promise.all([import('jspdf'), cargarLogo()]);
  const doc = dibujarRecibo(new Pdf({ unit: 'mm', format: 'a4', compress: true }), r, logo);
  return new File([doc.output('blob')], nombreArchivoRecibo(r), { type: 'application/pdf' });
}

export function descargar(archivo: File) {
  const url = URL.createObjectURL(archivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = archivo.name;
  document.body.append(a);
  a.click();
  a.remove();
  // Con margen: algunos celulares leen el archivo un rato después del toque.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** ¿El dispositivo puede mandar un PDF directo a WhatsApp, mail, etc.? (casi todos los celulares) */
export function puedeCompartirPdf(): boolean {
  try {
    return !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] });
  } catch {
    return false;
  }
}

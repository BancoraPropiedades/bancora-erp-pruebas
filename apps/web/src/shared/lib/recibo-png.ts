import type { Recibo } from './api/types';
import { formatDia, formatMontoExacto } from './format';
import { detalleItem, direccionRecibo, documentoPagador, numeroRecibo } from './recibos';

const ANCHO = 1000;
const MARGEN = 64;
const TINTA = '#1a1a1a';
const GRIS = '#5f5a51';
const ORO = '#dca13b';
const FUENTE = '"Source Sans 3", "Segoe UI", Arial, sans-serif';

function cargarImagen(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Corta un texto en renglones que entren en `ancho` px. */
function renglones(g: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const palabras = texto.split(/\s+/);
  const lineas: string[] = [];
  let actual = '';
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (g.measureText(prueba).width > ancho && actual) {
      lineas.push(actual);
      actual = p;
    } else actual = prueba;
  }
  if (actual) lineas.push(actual);
  return lineas;
}

/**
 * El recibo como imagen PNG (rediseño 2026-12, maqueta pantalla 3): para
 * mandarlo por WhatsApp como foto, que se ve sin abrir nada. Se dibuja en un
 * canvas con los mismos datos que la hoja impresa y el PDF.
 */
export async function imagenRecibo(r: Recibo): Promise<Blob> {
  // Medir primero con un canvas de prueba: el alto depende de los renglones.
  const medir = document.createElement('canvas').getContext('2d')!;
  medir.font = `22px ${FUENTE}`;
  const anchoDetalle = ANCHO - MARGEN * 2 - 220;
  const items = r.items.map((i) => ({ lineas: renglones(medir, detalleItem(i), anchoDetalle), importe: i.importe }));
  const obs = r.observaciones ? renglones(medir, r.observaciones, ANCHO - MARGEN * 2) : [];
  const alto =
    440 + items.reduce((acc, i) => acc + i.lineas.length * 30 + 18, 0) + 110 + (obs.length ? obs.length * 30 + 30 : 0) + 90;

  const escala = 2;
  const canvas = document.createElement('canvas');
  canvas.width = ANCHO * escala;
  canvas.height = alto * escala;
  const g = canvas.getContext('2d')!;
  g.scale(escala, escala);
  if (document.fonts?.ready) await document.fonts.ready;

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, ANCHO, alto);

  const m = r.moneda.codigo;
  const izq = (texto: string, x: number, y: number, fuente: string, color = TINTA) => {
    g.font = `${fuente} ${FUENTE}`;
    g.fillStyle = color;
    g.textAlign = 'left';
    g.fillText(texto, x, y);
  };
  const der = (texto: string, x: number, y: number, fuente: string, color = TINTA) => {
    g.font = `${fuente} ${FUENTE}`;
    g.fillStyle = color;
    g.textAlign = 'right';
    g.fillText(texto, x, y);
  };

  // Encabezado: el logo de la marca (el mismo de la hoja impresa); si no carga, el nombre en texto.
  const logo = await cargarImagen('/brand/logo-ink.svg');
  if (logo) {
    const alto = 70;
    // Proporción del viewBox del SVG (447.79 × 108.95): el SVG no trae ancho y alto propios.
    const ancho = alto * (447.79 / 108.95);
    g.drawImage(logo, MARGEN, 66, ancho, alto);
  } else {
    izq('BANCORA', MARGEN, 96, 'bold 42px');
    izq('PROPIEDADES', MARGEN + 2, 126, '600 17px', GRIS);
  }
  der('Recibo', ANCHO - MARGEN, 92, 'bold 32px');
  der(`${numeroRecibo(r.numero)} · ${formatDia(r.fecha)}`, ANCHO - MARGEN, 126, '20px', GRIS);
  g.fillStyle = ORO;
  g.fillRect(MARGEN, 156, ANCHO - MARGEN * 2, 4);

  // Quién paga
  let y = 210;
  izq('RECIBÍ DE', MARGEN, y, '600 15px', GRIS);
  izq(r.pagadorNombre, MARGEN, y + 34, 'bold 26px');
  const doc = documentoPagador(r);
  if (doc) izq(doc, MARGEN, y + 64, '19px', GRIS);
  const direccion = direccionRecibo(r.propiedad);
  if (direccion) {
    izq('PROPIEDAD', ANCHO / 2 + 20, y, '600 15px', GRIS);
    izq(direccion, ANCHO / 2 + 20, y + 34, '22px');
  }

  // Conceptos
  y = 330;
  izq('CONCEPTO', MARGEN, y, '600 15px', GRIS);
  der('IMPORTE', ANCHO - MARGEN, y, '600 15px', GRIS);
  g.fillStyle = '#e6e2da';
  g.fillRect(MARGEN, y + 14, ANCHO - MARGEN * 2, 1);
  y += 56;
  for (const it of items) {
    it.lineas.forEach((l, n) => izq(l, MARGEN, y + n * 30, '22px'));
    der(formatMontoExacto(it.importe, m), ANCHO - MARGEN, y, '22px');
    y += it.lineas.length * 30 + 18;
  }

  // Total
  g.fillStyle = TINTA;
  g.fillRect(MARGEN, y, ANCHO - MARGEN * 2, 2);
  y += 52;
  izq('Total', MARGEN, y, 'bold 30px');
  der(formatMontoExacto(r.total, m), ANCHO - MARGEN, y, 'bold 30px');
  y += 40;
  const estado =
    r.estado === 'COBRADO'
      ? `Pagado el ${formatDia(r.fechaCobro)}${r.metodoPago ? ` · ${r.metodoPago.etiqueta.toLowerCase()}` : ''}`
      : r.estado === 'ANULADO'
        ? 'ANULADO'
        : r.estado === 'EMITIDO'
          ? 'Pendiente de pago'
          : 'Borrador';
  izq(estado, MARGEN, y, '600 20px', r.estado === 'ANULADO' ? '#b5533c' : GRIS);

  if (obs.length) {
    y += 46;
    obs.forEach((l, n) => izq(l, MARGEN, y + n * 30, '20px', GRIS));
    y += obs.length * 30;
  }

  izq('San Carlos de Bariloche · Documento no válido como factura', MARGEN, alto - 42, '16px', GRIS);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo armar la imagen.'))), 'image/png'),
  );
}

export const nombreImagenRecibo = (r: Recibo) => `recibo-${r.numero ?? 'borrador'}.png`;

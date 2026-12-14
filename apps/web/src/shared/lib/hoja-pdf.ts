import type { jsPDF } from 'jspdf';

/**
 * Hoja A4 con la marca, para los comprobantes que se mandan por WhatsApp o
 * mail (2026-12-14): recibos y liquidaciones. Lleva texto real (se puede
 * buscar y copiar), no una imagen, y pasa de hoja sola.
 */
const ANCHO = 210;
const MARGEN = 18;
const DERECHA = ANCHO - MARGEN;
/** Debajo de esto va el pie. */
const FONDO = 264;
const RENGLON = 4.6;
const TINTA = '#2e2e2e';
const GRIS = '#6b6b6b';
const CLARO = '#8a8a8a';
const RAYA = '#ece9e2';

export interface LogoPdf {
  /** PNG en data URL. */
  datos: string;
  /** Ancho sobre alto. */
  proporcion: number;
}

export interface ColumnaPdf {
  titulo: string;
  /** Desde el margen izquierdo, en mm (la hoja útil mide 174). Con `derecha`, es donde termina. */
  x: number;
  /** Ancho para cortar el texto en renglones. */
  ancho: number;
  derecha?: boolean;
}

/** Las fuentes propias del PDF no tienen emojis ni comillas tipográficas: un texto pegado con ellos saldría ilegible. */
const legible = (texto: string) =>
  texto
    .normalize('NFC')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\u2022/g, '·')
    .replace(/\u2026/g, '...')
    .replace(/[\t\u2009\u202f]/g, ' ')
    .replace(/[^\n\x20-\x7e\xa0-\xff]/g, '');

export const nombreArchivo = (texto: string) =>
  texto
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110)
    .replace(/[ .]+$/, '') + '.pdf';

export function hojaPdf(doc: jsPDF, logo: LogoPdf | null) {
  let y = MARGEN;

  const estilo = (tamano: number, peso: 'normal' | 'bold' = 'normal', color = TINTA) =>
    doc.setFont('helvetica', peso).setFontSize(tamano).setTextColor(color);
  const raya = (alto: number, color: string, grosor = 0.2, desde = MARGEN) =>
    doc.setDrawColor(color).setLineWidth(grosor).line(desde, alto, DERECHA, alto);
  const partir = (texto: string, ancho: number) => doc.splitTextToSize(legible(texto), ancho) as string[];
  const escribir = (texto: string | string[], x: number, alto: number, derecha = false) =>
    doc.text(typeof texto === 'string' ? legible(texto) : texto, x, alto, { align: derecha ? 'right' : 'left' });
  /** Pasa de hoja si no entra; avisa si lo hizo. */
  const lugar = (alto: number) => {
    if (y + alto <= FONDO) return false;
    doc.addPage();
    y = MARGEN;
    return true;
  };

  return {
    encabezado(titulo: string, renglones: string[]) {
      if (logo) doc.addImage(logo.datos, 'PNG', MARGEN, y, 16 * logo.proporcion, 16);
      else {
        estilo(16, 'bold');
        escribir('Bancora Propiedades', MARGEN, y + 9);
      }
      estilo(17, 'bold');
      escribir(titulo, DERECHA, y + 5, true);
      estilo(10, 'normal', GRIS);
      renglones.forEach((r, i) => escribir(r, DERECHA, y + 11 + i * 5, true));
      y += 22;
      raya(y, '#dca13b', 0.6);
      y += 8;
    },

    /** Hasta tres datos, uno al lado del otro. */
    datos(datos: { titulo: string; valor: string; extra?: string | null }[]) {
      const columna = (DERECHA - MARGEN) / 3;
      let masAlto = 0;
      datos.forEach(({ titulo, valor, extra }, i) => {
        const x = MARGEN + columna * i;
        estilo(7.5, 'normal', CLARO);
        escribir(titulo.toUpperCase(), x, y);
        estilo(10.5, 'bold');
        const lineas = partir(valor, columna - 4);
        escribir(lineas, x, y + 5);
        let alto = 5 + lineas.length * RENGLON;
        if (extra) {
          estilo(9, 'normal', GRIS);
          const lineasExtra = partir(extra, columna - 4);
          escribir(lineasExtra, x, y + alto);
          alto += lineasExtra.length * RENGLON;
        }
        masAlto = Math.max(masAlto, alto);
      });
      y += masAlto + 5;
    },

    subtitulo(texto: string) {
      // Con lugar para los títulos y una fila: que no quede solo al pie de la hoja.
      if (!lugar(28)) y += 5;
      estilo(11.5, 'bold');
      escribir(texto, MARGEN, y);
      y += 7;
    },

    tabla(columnas: ColumnaPdf[], filas: string[][], vacia?: string) {
      const titulos = () => {
        estilo(8, 'bold', GRIS);
        columnas.forEach((c) => escribir(c.titulo.toUpperCase(), MARGEN + c.x, y, c.derecha));
        y += 2.5;
        raya(y, '#cfcac0');
        y += 5.5;
      };
      titulos();
      if (!filas.length && vacia) {
        estilo(10, 'normal', GRIS);
        escribir(vacia, MARGEN, y);
        y += 8;
      }
      for (const fila of filas) {
        estilo(10);
        const celdas = fila.map((texto, i) => (columnas[i]!.derecha ? [legible(texto)] : partir(texto, columnas[i]!.ancho)));
        const alto = Math.max(...celdas.map((c) => c.length)) * RENGLON + 3.5;
        if (lugar(alto)) {
          titulos();
          estilo(10);
        }
        celdas.forEach((lineas, i) => escribir(lineas, MARGEN + columnas[i]!.x, y, columnas[i]!.derecha));
        y += alto;
        raya(y - 4.5, RAYA);
      }
    },

    totales(renglones: [string, string][], final: [string, string]) {
      const x = MARGEN + 60;
      lugar(18 + renglones.length * 7);
      y += 4;
      for (const [etiqueta, valor] of renglones) {
        estilo(10.5);
        escribir(etiqueta, x, y);
        escribir(valor, DERECHA, y, true);
        raya(y + 2.5, RAYA, 0.2, x);
        y += 7;
      }
      y += renglones.length ? -2 : 1;
      raya(y, TINTA, 0.5, x);
      y += 7;
      estilo(13, 'bold');
      escribir(final[0], x, y);
      escribir(final[1], DERECHA, y, true);
      y += 10;
    },

    /** Texto libre, renglón por renglón por si cruza de hoja. */
    parrafo(texto: string, opciones: { color?: string; tamano?: number } = {}) {
      const { color = TINTA, tamano = 10 } = opciones;
      estilo(tamano, 'normal', color);
      for (const l of partir(texto, DERECHA - MARGEN)) {
        lugar(5);
        estilo(tamano, 'normal', color);
        escribir(l, MARGEN, y);
        y += 4.8;
      }
      y += 3;
    },

    /** Pie, número de hoja y marca de agua en todas las hojas. Va al final. */
    cerrar(pie: string[], marca: string | null, titulo: string) {
      const hojas = doc.getNumberOfPages();
      for (let h = 1; h <= hojas; h++) {
        doc.setPage(h);
        if (marca) {
          // Va encima del texto: transparente para que se siga leyendo.
          estilo(72, 'bold', '#e3b5aa');
          doc.saveGraphicsState();
          doc.setGState(doc.GState({ opacity: 0.45 }));
          doc.text(marca, ANCHO / 2 + 10, 175, { align: 'center', angle: 24 });
          doc.restoreGraphicsState();
        }
        raya(272, RAYA);
        estilo(8.5, 'normal', CLARO);
        pie.forEach((p, i) => escribir(p, MARGEN, 277 + i * 4.2));
        if (hojas > 1) escribir(`Hoja ${h} de ${hojas}`, DERECHA, 277 + pie.length * 4.2, true);
      }
      doc.setProperties({ title: titulo, author: 'Bancora Propiedades' });
      return doc;
    },
  };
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
    // Sin logo el comprobante sirve igual: va el nombre en texto.
    return null;
  }
}

/** Arma el archivo. La librería pesa: se baja recién al pedir el PDF. */
export async function archivoPdf(nombre: string, dibujar: (doc: jsPDF, logo: LogoPdf | null) => jsPDF): Promise<File> {
  const [{ jsPDF: Pdf }, logo] = await Promise.all([import('jspdf'), cargarLogo()]);
  const doc = dibujar(new Pdf({ unit: 'mm', format: 'a4', compress: true }), logo);
  return new File([doc.output('blob')], nombre, { type: 'application/pdf' });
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

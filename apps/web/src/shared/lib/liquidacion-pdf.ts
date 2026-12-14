import type { jsPDF } from 'jspdf';
import type { LiquidacionDetalle } from './api/types';
import { formatDia, formatFecha, formatMontoExacto } from './format';
import { archivoPdf, hojaPdf, nombreArchivo, type LogoPdf } from './hoja-pdf';
import { ETIQUETA_PAGADOR, nombrePeriodo } from './liquidaciones';

const direccionDe = ({ propiedad: p }: LiquidacionDetalle) =>
  [`${p.direccionCalle} ${p.direccionAltura}`, p.direccionUnidad].filter(Boolean).join(', ');

export const nombreArchivoLiquidacion = (l: LiquidacionDetalle) =>
  nombreArchivo(
    [
      `Liquidación${l.estado === 'BORRADOR' ? ' borrador' : ''} ${nombrePeriodo(l.periodoDesde).toLowerCase()}`,
      direccionDe(l),
      l.contacto.nombreCompleto,
    ].join(' - '),
  );

/** La liquidación del propietario como archivo PDF (2026-12-14): lo mismo que la hoja para imprimir. */
export function dibujarLiquidacion(doc: jsPDF, l: LiquidacionDetalle, logo: LogoPdf | null): jsPDF {
  const m = l.moneda.codigo;
  const hoja = hojaPdf(doc, logo);
  const titular = Number(l.porcentajeTitularidad);
  const imputado = (importe: string | null) => (importe ? formatMontoExacto(importe, m) : '-');
  const descuentan = l.gastos.filter((g) => g.seDescuenta);
  const informativos = l.gastos.length - descuentan.length;

  hoja.encabezado('Liquidación de alquiler', [nombrePeriodo(l.periodoDesde)]);
  hoja.datos([
    {
      titulo: 'Propietario',
      valor: l.contacto.nombreCompleto,
      extra: titular !== 100 ? `Titular del ${titular}% de la propiedad` : null,
    },
    { titulo: 'Propiedad', valor: direccionDe(l) },
    { titulo: 'Período', valor: `${formatDia(l.periodoDesde)} al ${formatDia(l.periodoHasta)}` },
  ]);

  hoja.subtitulo('Cobranzas');
  hoja.tabla(
    [
      { titulo: 'Fecha', x: 0, ancho: 33 },
      { titulo: 'Concepto', x: 34, ancho: 70 },
      { titulo: 'Importe', x: 140, ancho: 34, derecha: true },
      { titulo: titular !== 100 ? `Su ${titular}%` : 'Imputado', x: 174, ancho: 34, derecha: true },
    ],
    l.cobranzas.map((c) => [
      formatDia(c.fechaCobro),
      c.concepto,
      formatMontoExacto(c.importe, c.monedaCodigo),
      imputado(c.importeImputado),
    ]),
    'Sin cobranzas en el período.',
  );

  hoja.subtitulo('Gastos a cargo del propietario');
  hoja.tabla(
    [
      { titulo: 'Fecha', x: 0, ancho: 33 },
      { titulo: 'Concepto', x: 34, ancho: 49 },
      { titulo: 'Pagó', x: 86, ancho: 21 },
      { titulo: 'Importe', x: 140, ancho: 34, derecha: true },
      { titulo: 'Descuenta', x: 174, ancho: 34, derecha: true },
    ],
    descuentan.map((g) => [
      formatDia(g.fecha),
      g.concepto,
      ETIQUETA_PAGADOR[g.pagador] ?? g.pagador,
      formatMontoExacto(g.importe, g.monedaCodigo),
      imputado(g.importeImputado),
    ]),
    'Sin gastos a descontar en el período.',
  );
  if (informativos)
    hoja.parrafo(
      informativos === 1
        ? 'Además se registró un gasto que no se descuenta (pagado por usted o a cargo del inquilino).'
        : `Además se registraron ${informativos} gastos que no se descuentan (pagados por usted o a cargo del inquilino).`,
      { color: '#6b6b6b', tamano: 9 },
    );

  hoja.totales(
    [
      ['Total cobrado', formatMontoExacto(l.totalBruto, m)],
      ['Gastos', `- ${formatMontoExacto(l.totalGastos, m)}`],
      [
        `Honorarios de administración${l.comisionPorcentajeAplicada ? ` (${Number(l.comisionPorcentajeAplicada)}%)` : ''}`,
        `- ${formatMontoExacto(l.comision, m)}`,
      ],
    ],
    [Number(l.totalNeto) >= 0 ? 'Neto a rendir' : 'Saldo a favor de Bancora', formatMontoExacto(l.totalNeto, m)],
  );

  const borrador = l.estado === 'BORRADOR';
  return hoja.cerrar(
    [
      ...(l.tipoCambio
        ? [`Importes convertidos a ${m} con un tipo de cambio de ${Number(l.tipoCambio)} pesos por dólar.`]
        : []),
      [
        'Bancora Propiedades · San Carlos de Bariloche',
        l.cerradaAt ? `Liquidación cerrada el ${formatFecha(l.cerradaAt)}` : 'Borrador sujeto a cambios',
        l.movimiento && `Pagada el ${formatDia(l.movimiento.fecha)}`,
      ]
        .filter(Boolean)
        .join(' · '),
    ],
    borrador ? 'BORRADOR' : null,
    `Liquidación ${nombrePeriodo(l.periodoDesde).toLowerCase()} - ${direccionDe(l)}`,
  );
}

export const archivoLiquidacion = (l: LiquidacionDetalle) =>
  archivoPdf(nombreArchivoLiquidacion(l), (doc, logo) => dibujarLiquidacion(doc, l, logo));

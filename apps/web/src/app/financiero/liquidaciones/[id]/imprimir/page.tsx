'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { LiquidacionDetalle } from '@/shared/lib/api/types';
import { formatDia, formatFecha, formatMontoExacto } from '@/shared/lib/format';
import { archivoLiquidacion } from '@/shared/lib/liquidacion-pdf';
import { ETIQUETA_PAGADOR, nombrePeriodo } from '@/shared/lib/liquidaciones';
import { Button } from '@/shared/ui';
import { BotonesPdf } from '../../../BotonesPdf';
import styles from './imprimir.module.css';
import './imprimir-global.css';

/**
 * Hoja de la Liquidación para el propietario (2026-10-10): se imprime, o se
 * descarga o comparte como PDF (2026-12-14, `liquidacion-pdf.ts`). Al
 * imprimir se oculta todo el resto de la app (ver `imprimir-global.css`).
 */
export default function ImprimirLiquidacionPage() {
  const { id } = useParams<{ id: string }>();
  const [liq, setLiq] = useState<LiquidacionDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<LiquidacionDetalle>(`/financiero/liquidaciones/${id}`)
      .then(setLiq)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar la liquidación.'));
  }, [id]);

  if (!liq) return error ? <p>{error}</p> : null;

  const m = liq.moneda.codigo;
  const borrador = liq.estado === 'BORRADOR';
  const titular = Number(liq.porcentajeTitularidad);
  const gastosQueDescuentan = liq.gastos.filter((g) => g.seDescuenta);
  const gastosInformativos = liq.gastos.filter((g) => !g.seDescuenta);
  const direccion = [`${liq.propiedad.direccionCalle} ${liq.propiedad.direccionAltura}`, liq.propiedad.direccionUnidad]
    .filter(Boolean)
    .join(', ');

  return (
    <div>
      <div className={styles.barra}>
        <Link href={`/financiero/liquidaciones/${liq.id}`}>← Volver a la liquidación</Link>
        <span className={styles.acciones}>
          <BotonesPdf size="sm" generar={() => archivoLiquidacion(liq)} />
          <Button size="sm" onClick={() => window.print()}>
            Imprimir
          </Button>
        </span>
      </div>

      <article className={`${styles.hoja} hoja-liquidacion`}>
        {borrador && <div className={styles.marcaAgua}>BORRADOR</div>}
        <header className={styles.encabezado}>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo estático de la marca */}
          <img src="/brand/logo-ink.svg" alt="Bancora Propiedades" className={styles.logo} />
          <div className={styles.titulo}>
            <h1>Liquidación de alquiler</h1>
            <p>{nombrePeriodo(liq.periodoDesde)}</p>
          </div>
        </header>

        <section className={styles.datos}>
          <div>
            <span>Propietario</span>
            <strong>{liq.contacto.nombreCompleto}</strong>
            {titular !== 100 && <em>Titular del {titular}% de la propiedad</em>}
          </div>
          <div>
            <span>Propiedad</span>
            <strong>{direccion}</strong>
          </div>
          <div>
            <span>Período</span>
            <strong>
              {formatDia(liq.periodoDesde)} al {formatDia(liq.periodoHasta)}
            </strong>
          </div>
        </section>

        <h2>Cobranzas</h2>
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Concepto</th>
              <th className={styles.num}>Importe</th>
              <th className={styles.num}>{titular !== 100 ? `Su ${titular}%` : 'Imputado'}</th>
            </tr>
          </thead>
          <tbody>
            {liq.cobranzas.length === 0 && (
              <tr>
                <td colSpan={4}>Sin cobranzas en el período.</td>
              </tr>
            )}
            {liq.cobranzas.map((c) => (
              <tr key={c.id}>
                <td>{formatDia(c.fechaCobro)}</td>
                <td>{c.concepto}</td>
                <td className={styles.num}>{formatMontoExacto(c.importe, c.monedaCodigo)}</td>
                <td className={styles.num}>{c.importeImputado ? formatMontoExacto(c.importeImputado, m) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>Gastos a cargo del propietario</h2>
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Concepto</th>
              <th>Pagó</th>
              <th className={styles.num}>Importe</th>
              <th className={styles.num}>Descuenta</th>
            </tr>
          </thead>
          <tbody>
            {gastosQueDescuentan.length === 0 && (
              <tr>
                <td colSpan={5}>Sin gastos a descontar en el período.</td>
              </tr>
            )}
            {gastosQueDescuentan.map((g) => (
              <tr key={g.id}>
                <td>{formatDia(g.fecha)}</td>
                <td>{g.concepto}</td>
                <td>{ETIQUETA_PAGADOR[g.pagador]}</td>
                <td className={styles.num}>{formatMontoExacto(g.importe, g.monedaCodigo)}</td>
                <td className={styles.num}>{g.importeImputado ? formatMontoExacto(g.importeImputado, m) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {gastosInformativos.length > 0 && (
          <p className={styles.nota}>
            Además se registraron {gastosInformativos.length} gasto(s) que no se descuentan (pagados por usted o a cargo
            del inquilino).
          </p>
        )}

        <section className={styles.totales}>
          <div>
            <span>Total cobrado</span>
            <span>{formatMontoExacto(liq.totalBruto, m)}</span>
          </div>
          <div>
            <span>Gastos</span>
            <span>− {formatMontoExacto(liq.totalGastos, m)}</span>
          </div>
          <div>
            <span>Honorarios de administración{liq.comisionPorcentajeAplicada ? ` (${Number(liq.comisionPorcentajeAplicada)}%)` : ''}</span>
            <span>− {formatMontoExacto(liq.comision, m)}</span>
          </div>
          <div className={styles.neto}>
            <span>{Number(liq.totalNeto) >= 0 ? 'Neto a rendir' : 'Saldo a favor de Bancora'}</span>
            <span>{formatMontoExacto(liq.totalNeto, m)}</span>
          </div>
        </section>

        <footer className={styles.pie}>
          {liq.tipoCambio && <p>Importes convertidos a {m} con un tipo de cambio de {Number(liq.tipoCambio)} pesos por dólar.</p>}
          <p>
            Bancora Propiedades · San Carlos de Bariloche
            {liq.cerradaAt ? ` · Liquidación cerrada el ${formatFecha(liq.cerradaAt)}` : ' · Borrador sujeto a cambios'}
            {liq.movimiento ? ` · Pagada el ${formatDia(liq.movimiento.fecha)}` : ''}
          </p>
        </footer>
      </article>
    </div>
  );
}

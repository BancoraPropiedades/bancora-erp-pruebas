'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Liquidacion, ResultadoGeneracionLiquidaciones } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';
import { FileTextIcon } from '@/shared/lib/icons';
import { ESTADO_LIQUIDACION, mesAnterior, nombrePeriodo } from '@/shared/lib/liquidaciones';
import { Badge, Button, DataTable, dataTable, EmptyState } from '@/shared/ui';
import styles from '../financiero.module.css';

/**
 * Liquidaciones al propietario (2026-10-10, módulo 3): se elige el mes, se
 * generan de una vez los borradores de todas las propiedades con cobranzas o
 * gastos, se revisan, y se cierran una por una.
 */
export default function LiquidacionesPage() {
  const [mes, setMes] = useState(mesAnterior());
  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[] | null>(null);
  const [generando, setGenerando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoGeneracionLiquidaciones | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [anio, numeroMes] = mes.split('-').map(Number) as [number, number];

  const recargar = useCallback(() => {
    if (!anio || !numeroMes) return;
    apiGet<Liquidacion[]>(`/financiero/liquidaciones?anio=${anio}&mes=${numeroMes}`)
      .then(setLiquidaciones)
      .catch(() => setLiquidaciones([]));
  }, [anio, numeroMes]);

  useEffect(() => {
    setResultado(null);
    recargar();
  }, [recargar]);

  async function generar() {
    setGenerando(true);
    setError(null);
    try {
      setResultado(await apiPost<ResultadoGeneracionLiquidaciones>('/financiero/liquidaciones/generar', { anio, mes: numeroMes }));
      recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron generar las liquidaciones.');
    } finally {
      setGenerando(false);
    }
  }

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Liquidaciones</h1>
          <p className={styles.subtitle}>
            Lo que se le rinde a cada propietario por mes: lo cobrado de su parte, menos gastos y comisión.
          </p>
        </div>
      </div>

      <div className={styles.barraLiquidaciones}>
        <label>
          Mes
          <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} />
        </label>
        <Button variant="primary" disabled={generando} onClick={generar}>
          {generando ? 'Generando…' : `Generar / actualizar ${nombrePeriodo(`${mes}-01`)}`}
        </Button>
        <span className={styles.ayuda}>
          Crea un borrador por propietario de cada propiedad con cobranzas o gastos en el mes. Las cerradas no se tocan.
        </span>
      </div>

      {error && <p className={styles.error}>{error}</p>}
      {resultado && (
        <div className={styles.resultadoGeneracion}>
          <p>
            {resultado.creadas} nuevas · {resultado.actualizadas} actualizadas · {resultado.yaCerradas} ya cerradas
          </p>
          {resultado.omitidas.length > 0 && (
            <ul>
              {resultado.omitidas.map((o) => (
                <li key={o.propiedadId}>
                  <strong>{o.direccion}</strong>: {o.motivo}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {liquidaciones === null ? null : liquidaciones.length === 0 ? (
        <EmptyState
          icon={FileTextIcon}
          title={`Sin liquidaciones de ${nombrePeriodo(`${mes}-01`)}`}
          description="Generalas con el botón: se arman con las cobranzas y los gastos cargados en Tesorería."
        />
      ) : (
        <DataTable minWidth={900} aria-label="Liquidaciones del mes">
          <colgroup>
            <col />
            <col style={{ width: '14rem' }} />
            <col style={{ width: '7.5rem' }} />
            <col style={{ width: '9rem' }} />
            <col style={{ width: '8.5rem' }} />
            <col style={{ width: '8.5rem' }} />
            <col style={{ width: '9.5rem' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Propiedad</th>
              <th>Propietario</th>
              <th>Estado</th>
              <th className={dataTable.numerico}>Cobrado</th>
              <th className={dataTable.numerico}>Gastos</th>
              <th className={dataTable.numerico}>Comisión</th>
              <th className={dataTable.numerico}>Neto</th>
            </tr>
          </thead>
          <tbody>
            {liquidaciones.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link href={`/financiero/liquidaciones/${l.id}`}>
                    {l.propiedad.direccionCalle} {l.propiedad.direccionAltura}
                    {l.propiedad.direccionUnidad ? `, ${l.propiedad.direccionUnidad}` : ''}
                  </Link>
                  {l.faltaTipoCambio && <span className={styles.avisoFila}>Falta tipo de cambio</span>}
                </td>
                <td>
                  {l.contacto.nombreCompleto}
                  {Number(l.porcentajeTitularidad) !== 100 && (
                    <span className={dataTable.secundario}>{Number(l.porcentajeTitularidad)}% de la propiedad</span>
                  )}
                </td>
                <td>
                  <Badge variant={ESTADO_LIQUIDACION[l.estado].variante}>{ESTADO_LIQUIDACION[l.estado].etiqueta}</Badge>
                </td>
                <td className={dataTable.numerico}>{formatMonto(l.totalBruto, l.moneda.codigo)}</td>
                <td className={dataTable.numerico}>{formatMonto(l.totalGastos, l.moneda.codigo)}</td>
                <td className={dataTable.numerico}>{formatMonto(l.comision, l.moneda.codigo)}</td>
                <td className={dataTable.numerico}>{formatMonto(l.totalNeto, l.moneda.codigo)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

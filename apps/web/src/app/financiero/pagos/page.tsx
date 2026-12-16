'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { Gasto } from '@/shared/lib/api/types';
import { formatDiaCorto, formatMonto, hoyISOArgentina } from '@/shared/lib/format';
import { ETIQUETA_PAGADOR, nombrePeriodo } from '@/shared/lib/liquidaciones';
import { DataTable, dataTable } from '@/shared/ui';
import { ResumenTesoreria, useDatosTesoreria } from '../ResumenTesoreria';
import styles from '../tesoreria.module.css';

/** Quién termina pagando el gasto, en palabras. */
function aCargoDe(g: Gasto): string {
  const pct = Number(g.porcentajeResponsablePropietario);
  if (pct >= 100) return 'Propietario (se descuenta)';
  if (pct > 0) return `Propietario ${pct}% (se descuenta)`;
  return ETIQUETA_PAGADOR[g.pagador] ?? g.pagador;
}

/**
 * Tesorería → Pagos (rediseño 2026-12, maqueta pantalla 2): lo que hay que
 * rendirles a los propietarios —liquidaciones sin pagar, con su botón— y los
 * gastos del mes. Para armar las liquidaciones de un mes sigue estando
 * Liquidaciones; para el detalle de gastos, Gastos.
 */
export default function PagosPage() {
  const { datos, error } = useDatosTesoreria();
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const mes = hoyISOArgentina().slice(0, 7);

  useEffect(() => {
    apiGet<Gasto[]>(`/financiero/gastos?desde=${mes}-01`)
      .then((lista) => setGastos([...lista].sort((a, b) => b.fecha.localeCompare(a.fecha))))
      .catch(() => setGastos([]));
  }, [mes]);

  const liquidaciones = [...(datos?.liquidaciones ?? [])].sort((a, b) =>
    a.periodoDesde.localeCompare(b.periodoDesde),
  );

  return (
    <div>
      <ResumenTesoreria activa="pagos" datos={datos} />
      {error && <p className={styles.error}>No se pudo cargar Tesorería. Probá recargar la página.</p>}

      <section className={styles.seccion}>
        <div className={styles.barra}>
          <h2>A propietarios</h2>
          <Link href="/financiero/liquidaciones" className={styles.accion}>
            Armar liquidaciones de un mes
          </Link>
        </div>
        {datos &&
          (liquidaciones.length === 0 ? (
            <p className={styles.vacio}>No hay liquidaciones sin pagar.</p>
          ) : (
            <DataTable minWidth={820} aria-label="Liquidaciones sin pagar">
              <colgroup>
                <col />
                <col style={{ width: '9rem' }} />
                <col style={{ width: '9.5rem' }} />
                <col style={{ width: '10rem' }} />
                <col style={{ width: '10rem' }} />
                <col style={{ width: '7rem' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Propietario</th>
                  <th>Mes</th>
                  <th className={dataTable.numerico}>Cobrado</th>
                  <th className={dataTable.numerico}>Gastos y comisión</th>
                  <th className={dataTable.numerico}>A rendir</th>
                  <th>
                    <span className="visually-hidden">Acción</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {liquidaciones.map((l) => {
                  const descuentos = Number(l.totalGastos) + Number(l.comision);
                  const borrador = l.estado === 'BORRADOR';
                  return (
                    <tr key={l.id}>
                      <td>
                        {l.contacto.nombreCompleto}
                        <span className={dataTable.secundario}>
                          {l.propiedad.direccionCalle} {l.propiedad.direccionAltura}
                          {l.propiedad.direccionUnidad ? `, ${l.propiedad.direccionUnidad}` : ''}
                        </span>
                      </td>
                      <td>
                        {nombrePeriodo(l.periodoDesde)}
                        {borrador && <span className={dataTable.secundario}>Sin cerrar</span>}
                      </td>
                      <td className={dataTable.numerico}>{formatMonto(l.totalBruto, l.moneda.codigo)}</td>
                      <td className={dataTable.numerico}>
                        {descuentos > 0 ? `− ${formatMonto(descuentos, l.moneda.codigo)}` : '—'}
                      </td>
                      <td className={dataTable.numerico}>
                        <b>{formatMonto(l.totalNeto, l.moneda.codigo)}</b>
                      </td>
                      <td>
                        <Link
                          href={borrador ? `/financiero/liquidaciones/${l.id}` : `/financiero/salida?pago=${l.id}`}
                          className={clsx(styles.accion, !borrador && styles.accionPrimaria)}
                        >
                          {borrador ? 'Revisar' : 'Pagar'}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          ))}
      </section>

      <section className={styles.seccion}>
        <div className={styles.barra}>
          <h2>Gastos del mes</h2>
          <Link href="/financiero/salida" className={styles.accion}>
            + Registrar gasto
          </Link>
        </div>
        {gastos &&
          (gastos.length === 0 ? (
            <p className={styles.vacio}>No hay gastos cargados este mes.</p>
          ) : (
            <DataTable minWidth={680} aria-label="Gastos del mes">
              <colgroup>
                <col style={{ width: '7.5rem' }} />
                <col />
                <col style={{ width: '14rem' }} />
                <col style={{ width: '10rem' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Gasto</th>
                  <th>A cargo de</th>
                  <th className={dataTable.numerico}>Importe</th>
                </tr>
              </thead>
              <tbody>
                {gastos.map((g) => (
                  <tr key={g.id}>
                    <td>{formatDiaCorto(g.fecha)}</td>
                    <td>
                      {g.categoria?.etiqueta ?? 'Gasto'}
                      <span className={dataTable.secundario}>
                        {g.propiedad.direccionCalle} {g.propiedad.direccionAltura}
                      </span>
                    </td>
                    <td>{aCargoDe(g)}</td>
                    <td className={dataTable.numerico}>{formatMonto(g.importe, g.moneda.codigo)}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          ))}
        <p className={styles.pie}>
          <Link href="/financiero/gastos">Ver todos los gastos</Link>
        </p>
      </section>
    </div>
  );
}

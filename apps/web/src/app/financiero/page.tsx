'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { ReciboResumen } from '@/shared/lib/api/types';
import { formatDiaCorto, formatMonto, hoyISOArgentina } from '@/shared/lib/format';
import { numeroRecibo } from '@/shared/lib/recibos';
import { DataTable, dataTable } from '@/shared/ui';
import { ResumenTesoreria, useDatosTesoreria } from './ResumenTesoreria';
import styles from './tesoreria.module.css';

interface Pendiente {
  id: string;
  vence: string;
  quien: string;
  propiedad: string;
  concepto: string;
  importe: string;
  moneda: string;
  href: string;
}

const direccion = (p: { direccionCalle: string; direccionAltura: string; direccionUnidad: string | null } | null) =>
  p ? `${p.direccionCalle} ${p.direccionAltura}${p.direccionUnidad ? `, ${p.direccionUnidad}` : ''}` : '';

/**
 * Tesorería → Cobros (rediseño 2026-12, maqueta pantalla 2: "de 7 pestañas
 * a 4"). Todo lo que hay que cobrar en una sola lista —cuotas de depósitos y
 * comisiones, y recibos emitidos sin cobrar— con su botón "Cobrar", y lo ya
 * cobrado con su recibo. Las pantallas de antes (Por cobrar, Recibos,
 * Cobranzas) siguen existiendo y se llega desde acá.
 */
export default function CobrosPage() {
  const { datos, error, recargar } = useDatosTesoreria();
  const [vista, setVista] = useState<'pendientes' | 'cobrados'>('pendientes');
  const [concepto, setConcepto] = useState('');
  const [cobrados, setCobrados] = useState<ReciboResumen[] | null>(null);
  const hoy = hoyISOArgentina();

  useEffect(() => {
    if (vista !== 'cobrados' || cobrados) return;
    apiGet<ReciboResumen[]>('/financiero/recibos?estado=COBRADO')
      .then(setCobrados)
      .catch(() => setCobrados([]));
  }, [vista, cobrados]);

  // Volver a la pestaña (p. ej. después de cobrar en otra pantalla) trae los números al día.
  useEffect(() => {
    const alVolver = () => document.visibilityState === 'visible' && recargar();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [recargar]);

  const pendientes: Pendiente[] = useMemo(() => {
    if (!datos) return [];
    return [
      ...datos.cuotas.map((c) => ({
        id: `cuota-${c.id}`,
        vence: c.vencimiento.slice(0, 10),
        quien: c.contacto.nombreCompleto,
        propiedad: direccion(c.contrato.propiedad),
        concepto: `${c.concepto.etiqueta}${c.cuotas > 1 ? ` · cuota ${c.cuota} de ${c.cuotas}` : ''}`,
        importe: c.importe,
        moneda: c.moneda.codigo,
        href: c.contrato.propiedad
          ? `/financiero/recibos/nuevo?propiedad=${c.contrato.propiedad.id}&cobro=${c.id}`
          : '/financiero/por-cobrar',
      })),
      ...datos.recibosSinCobrar.map((r) => ({
        id: `recibo-${r.id}`,
        vence: r.fecha.slice(0, 10),
        quien: r.pagadorNombre,
        propiedad: direccion(r.propiedad),
        concepto: r.items.map((i) => i.concepto.etiqueta).join(' + ') || 'Recibo',
        importe: r.total,
        moneda: r.moneda.codigo,
        href: `/financiero/recibos/${r.id}`,
      })),
    ].sort((a, b) => a.vence.localeCompare(b.vence));
  }, [datos]);

  const conceptos = useMemo(
    () => [...new Set(pendientes.map((p) => p.concepto.split(' · ')[0]!))].sort(),
    [pendientes],
  );
  const visibles = concepto ? pendientes.filter((p) => p.concepto.startsWith(concepto)) : pendientes;

  return (
    <div>
      <ResumenTesoreria activa="cobros" datos={datos} />
      {error && <p className={styles.error}>No se pudo cargar Tesorería. Probá recargar la página.</p>}

      <div className={styles.barra}>
        <h2>Cobros</h2>
        <div className={styles.filtros}>
          <div className={styles.segmento} role="group" aria-label="Qué cobros mostrar">
            <button
              type="button"
              className={clsx(vista === 'pendientes' && styles.segmentoActivo)}
              aria-pressed={vista === 'pendientes'}
              onClick={() => setVista('pendientes')}
            >
              Pendientes {datos ? pendientes.length : ''}
            </button>
            <button
              type="button"
              className={clsx(vista === 'cobrados' && styles.segmentoActivo)}
              aria-pressed={vista === 'cobrados'}
              onClick={() => setVista('cobrados')}
            >
              Cobrados
            </button>
          </div>
          {vista === 'pendientes' && conceptos.length > 1 && (
            <select aria-label="Concepto" value={concepto} onChange={(e) => setConcepto(e.target.value)}>
              <option value="">Todos los conceptos</option>
              {conceptos.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {vista === 'pendientes' &&
        datos &&
        (visibles.length === 0 ? (
          <p className={styles.vacio}>No hay nada pendiente de cobro. Todo al día.</p>
        ) : (
          <DataTable minWidth={760} aria-label="Cobros pendientes">
            <colgroup>
              <col style={{ width: '7.5rem' }} />
              <col />
              <col style={{ width: '30%' }} />
              <col style={{ width: '10rem' }} />
              <col style={{ width: '7rem' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Vence</th>
                <th>Quién paga · propiedad</th>
                <th>Concepto</th>
                <th className={dataTable.numerico}>Importe</th>
                <th>
                  <span className="visually-hidden">Acción</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.vence === hoy ? 'Hoy' : formatDiaCorto(p.vence)}
                    {p.vence < hoy && <span className={styles.vencido}>vencido</span>}
                  </td>
                  <td>
                    {p.quien}
                    {p.propiedad && <span className={dataTable.secundario}>{p.propiedad}</span>}
                  </td>
                  <td>{p.concepto}</td>
                  <td className={dataTable.numerico}>{formatMonto(p.importe, p.moneda)}</td>
                  <td>
                    <Link href={p.href} className={clsx(styles.accion, styles.accionPrimaria)}>
                      Cobrar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ))}

      {vista === 'cobrados' &&
        cobrados &&
        (cobrados.length === 0 ? (
          <p className={styles.vacio}>Todavía no hay recibos cobrados.</p>
        ) : (
          <DataTable minWidth={720} aria-label="Cobros hechos">
            <colgroup>
              <col style={{ width: '7.5rem' }} />
              <col />
              <col style={{ width: '9rem' }} />
              <col style={{ width: '10rem' }} />
              <col style={{ width: '8rem' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Quién pagó</th>
                <th>Recibo</th>
                <th className={dataTable.numerico}>Importe</th>
                <th>
                  <span className="visually-hidden">Recibo</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {cobrados.map((r) => (
                <tr key={r.id}>
                  <td>{formatDiaCorto(r.fecha)}</td>
                  <td>
                    {r.pagadorNombre}
                    <span className={dataTable.secundario}>
                      {r.items.map((i) => i.concepto.etiqueta).join(' + ')}
                      {r.propiedad ? ` · ${direccion(r.propiedad)}` : ''}
                    </span>
                  </td>
                  <td className={dataTable.numerico}>{numeroRecibo(r.numero)}</td>
                  <td className={dataTable.numerico}>{formatMonto(r.total, r.moneda.codigo)}</td>
                  <td>
                    <Link href={`/financiero/recibos/${r.id}`} className={styles.accion}>
                      Ver recibo
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ))}

      <p className={styles.pie}>
        También: <Link href="/financiero/recibos">todos los recibos</Link> ·{' '}
        <Link href="/financiero/por-cobrar">agenda de cuotas</Link> ·{' '}
        <Link href="/financiero/cobranzas">cobranzas sueltas</Link>
      </p>
    </div>
  );
}

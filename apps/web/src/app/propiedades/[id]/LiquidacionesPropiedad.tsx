'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Liquidacion, ResultadoGeneracionLiquidaciones } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';
import { CreditCardIcon } from '@/shared/lib/icons';
import { ESTADO_LIQUIDACION, mesAnterior, nombrePeriodo } from '@/shared/lib/liquidaciones';
import { Badge, Button, DataTable, dataTable, EmptyState } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/** Mismos roles que exige la API para Liquidaciones (Tesorería). */
const ROLES_FINANZAS = ['administrador', 'administracion_contable'];

/** Pestaña Liquidaciones de la ficha (2026-10-10): las de esta propiedad y generar un mes solo para ella. */
export function LiquidacionesPropiedad({ propiedadId }: { propiedadId: string }) {
  const { roles } = useSession();
  const puedeVer = roles.some((r) => ROLES_FINANZAS.includes(r));
  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[] | null>(null);
  const [mes, setMes] = useState(mesAnterior());
  const [generando, setGenerando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const recargar = useCallback(() => {
    apiGet<Liquidacion[]>(`/financiero/liquidaciones?propiedadId=${propiedadId}`)
      .then(setLiquidaciones)
      .catch(() => setLiquidaciones([]));
  }, [propiedadId]);

  useEffect(() => {
    if (puedeVer) recargar();
  }, [puedeVer, recargar]);

  async function generar() {
    const [anio, numeroMes] = mes.split('-').map(Number);
    setGenerando(true);
    setAviso(null);
    try {
      const r = await apiPost<ResultadoGeneracionLiquidaciones>('/financiero/liquidaciones/generar', {
        anio,
        mes: numeroMes,
        propiedadId,
      });
      setAviso(
        r.omitidas[0]?.motivo ??
          (r.creadas + r.actualizadas > 0
            ? `${r.creadas + r.actualizadas} liquidación(es) de ${nombrePeriodo(`${mes}-01`)} listas para revisar.`
            : 'Ese mes ya estaba cerrado.'),
      );
      recargar();
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'No se pudo generar.');
    } finally {
      setGenerando(false);
    }
  }

  if (!puedeVer) {
    return (
      <EmptyState
        icon={CreditCardIcon}
        title="Solo para administración"
        description="Las liquidaciones son parte de Tesorería: las ven el administrador y administración contable."
      />
    );
  }
  if (liquidaciones === null) return null;

  return (
    <div>
      <div className={styles.sectionHeader}>
        <span className={styles.ayudaNota}>{aviso ?? 'Una por propietario y por mes.'}</span>
        <span className={styles.filaGenerar}>
          <input type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} aria-label="Mes" />
          <Button size="sm" variant="primary" disabled={generando} onClick={generar}>
            {generando ? 'Generando…' : 'Generar mes'}
          </Button>
        </span>
      </div>
      {liquidaciones.length === 0 ? (
        <EmptyState icon={CreditCardIcon} title="Sin liquidaciones" description="Todavía no se generó ninguna liquidación de esta propiedad." />
      ) : (
        <DataTable minWidth={640} aria-label="Liquidaciones de la propiedad">
          <colgroup>
            <col style={{ width: '10rem' }} />
            <col />
            <col style={{ width: '7.5rem' }} />
            <col style={{ width: '10rem' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Mes</th>
              <th>Propietario</th>
              <th>Estado</th>
              <th className={dataTable.numerico}>Neto</th>
            </tr>
          </thead>
          <tbody>
            {liquidaciones.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link href={`/financiero/liquidaciones/${l.id}`}>
                    {nombrePeriodo(l.periodoDesde)}
                  </Link>
                </td>
                <td>{l.contacto.nombreCompleto}</td>
                <td>
                  <Badge variant={ESTADO_LIQUIDACION[l.estado].variante}>{ESTADO_LIQUIDACION[l.estado].etiqueta}</Badge>
                </td>
                <td className={dataTable.numerico}>{formatMonto(l.totalNeto, l.moneda.codigo)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

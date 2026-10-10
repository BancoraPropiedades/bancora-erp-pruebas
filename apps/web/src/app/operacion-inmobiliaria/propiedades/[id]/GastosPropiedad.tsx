'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Gasto, PagadorGasto } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { DollarSignIcon } from '@/shared/lib/icons';
import { Badge, DataTable, dataTable, EmptyState } from '@/shared/ui';
import { NuevoGastoButton } from '../../../financiero/gastos/NuevoGastoButton';
import styles from './propiedad-detail.module.css';

const ETIQUETA_PAGADOR: Record<PagadorGasto, string> = {
  BANCORA: 'Bancora',
  INQUILINO: 'Inquilino',
  PROPIETARIO: 'Propietario',
};

/** Mismos roles que exige la API en `GET /financiero/gastos` (Tesorería). */
const ROLES_FINANZAS = ['administrador', 'administracion_contable'];

/**
 * Pestaña Gastos de la ficha (2026-10-10): los Gastos de esta Propiedad, con
 * alta directa. Es una vista de Tesorería, así que la ven los mismos roles.
 */
export function GastosPropiedad({ propiedadId, etiqueta }: { propiedadId: string; etiqueta: string }) {
  const { roles } = useSession();
  const puedeVer = roles.some((r) => ROLES_FINANZAS.includes(r));
  const [gastos, setGastos] = useState<Gasto[] | null>(null);

  const recargar = useCallback(() => {
    apiGet<Gasto[]>(`/financiero/gastos?propiedadId=${propiedadId}`)
      .then(setGastos)
      .catch(() => setGastos([]));
  }, [propiedadId]);

  useEffect(() => {
    if (puedeVer) recargar();
  }, [puedeVer, recargar]);

  if (!puedeVer) {
    return (
      <EmptyState
        icon={DollarSignIcon}
        title="Solo para administración"
        description="Los gastos son parte de Tesorería: los ven el administrador y administración contable."
      />
    );
  }
  if (gastos === null) return null;

  // Total por moneda (no se suman pesos con dólares).
  const totales = new Map<string, number>();
  for (const g of gastos) totales.set(g.moneda.codigo, (totales.get(g.moneda.codigo) ?? 0) + Number(g.importe));

  return (
    <div>
      <div className={styles.sectionHeader}>
        <span className={styles.rowMeta}>
          {gastos.length > 0 &&
            `Total: ${[...totales].map(([moneda, total]) => formatMonto(String(total), moneda)).join(' · ')}`}
        </span>
        <NuevoGastoButton onCreado={recargar} propiedadFija={{ id: propiedadId, etiqueta }} />
      </div>
      {gastos.length === 0 ? (
        <EmptyState icon={DollarSignIcon} title="Sin gastos" description="Todavía no se registró ningún gasto de esta propiedad." />
      ) : (
        <DataTable minWidth={640} aria-label="Gastos de la propiedad">
          <colgroup>
            <col style={{ width: '9rem' }} />
            <col />
            <col style={{ width: '9rem' }} />
            <col style={{ width: '10rem' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Categoría</th>
              <th>Pagador</th>
              <th className={dataTable.numerico}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {gastos.map((g) => (
              <tr key={g.id}>
                <td>{formatDia(g.fecha)}</td>
                <td>
                  {g.categoria?.etiqueta ?? '—'}
                  {g.contrato && <span className={dataTable.secundario}>Asociado a un contrato</span>}
                </td>
                <td>
                  <Badge variant="neutral">{ETIQUETA_PAGADOR[g.pagador]}</Badge>
                </td>
                <td className={dataTable.numerico}>{formatMonto(g.importe, g.moneda.codigo)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

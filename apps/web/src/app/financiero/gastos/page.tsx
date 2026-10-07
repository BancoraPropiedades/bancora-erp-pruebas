'use client';

import { useCallback, useEffect, useState } from 'react';
import { FileTextIcon } from '@/shared/lib/icons';
import { apiGet } from '@/shared/lib/api/client';
import type { Gasto, PagadorGasto } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { Badge, DataTable, dataTable, EmptyState } from '@/shared/ui';
import { NuevoGastoButton } from './NuevoGastoButton';
import styles from '../financiero.module.css';

const ETIQUETA_PAGADOR: Record<PagadorGasto, string> = {
  BANCORA: 'Bancora',
  INQUILINO: 'Inquilino',
  PROPIETARIO: 'Propietario',
};

/** Listado de Gastos (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md) — la pestaña ya existía en `financiero/layout.tsx`, sin página. */
export default function GastosPage() {
  const [gastos, setGastos] = useState<Gasto[] | null>(null);

  const recargar = useCallback(() => {
    apiGet<Gasto[]>('/financiero/gastos')
      .then(setGastos)
      .catch(() => setGastos([]));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  if (gastos === null) return null;

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Gastos</h1>
          <p className={styles.subtitle}>Gastos asociados a una Propiedad — operativos de Bancora o a cargo del propietario/inquilino.</p>
        </div>
        <NuevoGastoButton onCreado={recargar} />
      </div>

      {gastos.length === 0 ? (
        <EmptyState icon={FileTextIcon} title="Todavía no hay Gastos" description="Registrá el primero desde una Propiedad." />
      ) : (
        <DataTable minWidth={760}>
          <colgroup>
            <col style={{ width: '12%' }} />
            <col />
            <col style={{ width: '18%' }} />
            <col style={{ width: '18%' }} />
            <col style={{ width: '14%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Propiedad</th>
              <th>Categoría</th>
              <th>Pagador</th>
              <th className={dataTable.numerico}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {gastos.map((gasto) => (
              <tr key={gasto.id}>
                <td>{formatDia(gasto.fecha)}</td>
                <td>
                  {gasto.propiedad.direccionCalle} {gasto.propiedad.direccionAltura}
                </td>
                <td>{gasto.categoria?.etiqueta ?? '—'}</td>
                <td>
                  <Badge variant="neutral">{ETIQUETA_PAGADOR[gasto.pagador]}</Badge>
                </td>
                <td className={dataTable.numerico}>{formatMonto(gasto.importe, gasto.moneda.codigo)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

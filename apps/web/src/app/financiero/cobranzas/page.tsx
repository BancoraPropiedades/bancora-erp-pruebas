'use client';

import { useCallback, useEffect, useState } from 'react';
import { CreditCardIcon } from '@/shared/lib/icons';
import { apiGet } from '@/shared/lib/api/client';
import type { Cobranza } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { Badge, DataTable, dataTable, EmptyState } from '@/shared/ui';
import { NuevaCobranzaButton } from './NuevaCobranzaButton';
import styles from '../financiero.module.css';

/**
 * Listado de Cobranzas (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md) — la
 * pestaña ya existía en `financiero/layout.tsx`, sin página. `alquiler`/
 * `contrato` vienen con include plano (ver `Cobranza` en types.ts): solo
 * se puede mostrar su id, no una Propiedad/inquilino legible — honesto con
 * lo que la API realmente devuelve acá, sin inventar un nombre.
 */
export default function CobranzasPage() {
  const [cobranzas, setCobranzas] = useState<Cobranza[] | null>(null);

  const recargar = useCallback(() => {
    apiGet<Cobranza[]>('/financiero/cobranzas')
      .then(setCobranzas)
      .catch(() => setCobranzas([]));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  if (cobranzas === null) return null;

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Cobranzas</h1>
          <p className={styles.subtitle}>Cobros de alquiler vinculados a un Contrato — cada uno genera su Movimiento Financiero real.</p>
        </div>
        <NuevaCobranzaButton onCreada={recargar} />
      </div>

      {cobranzas.length === 0 ? (
        <EmptyState icon={CreditCardIcon} title="Todavía no hay Cobranzas" description="Registrá la primera desde un Contrato con Alquiler activo." />
      ) : (
        <DataTable minWidth={720}>
          <colgroup>
            <col style={{ width: '12%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '18%' }} />
            <col />
            <col style={{ width: '15%' }} />
            <col style={{ width: '14%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Fecha de cobro</th>
              <th>Período</th>
              <th>Contrato</th>
              <th>Concepto</th>
              <th>Método de pago</th>
              <th className={dataTable.numerico}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {cobranzas.map((cobranza) => (
              <tr key={cobranza.id}>
                <td>{formatDia(cobranza.fechaCobro)}</td>
                <td>{formatDia(cobranza.periodoDevengado)}</td>
                <td>{cobranza.contrato ? `Contrato ${cobranza.contrato.id.slice(0, 8)}` : cobranza.alquiler ? `Alquiler ${cobranza.alquiler.id.slice(0, 8)}` : '—'}</td>
                <td>
                  {cobranza.concepto.etiqueta}{' '}
                  {cobranza.anuladaAt && <Badge variant="danger">anulada</Badge>}
                </td>
                <td>{cobranza.metodoPago.etiqueta}</td>
                <td className={dataTable.numerico}>{formatMonto(cobranza.importe, cobranza.moneda.codigo)}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

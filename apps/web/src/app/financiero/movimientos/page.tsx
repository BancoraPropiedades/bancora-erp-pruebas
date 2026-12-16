'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DollarSignIcon } from '@/shared/lib/icons';
import { apiGet } from '@/shared/lib/api/client';
import type { MovimientoFinanciero } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { Badge, DataTable, dataTable, EmptyState } from '@/shared/ui';
import styles from '../financiero.module.css';
import { ResumenTesoreria, useDatosTesoreria } from '../ResumenTesoreria';
import tesoreria from '../tesoreria.module.css';

const VARIANTE_TIPO: Record<MovimientoFinanciero['tipo'], 'success' | 'danger' | 'info' | 'warning'> = {
  INGRESO: 'success',
  EGRESO: 'danger',
  TRANSFERENCIA: 'info',
  AJUSTE: 'warning',
};

const ETIQUETA_TIPO: Record<MovimientoFinanciero['tipo'], string> = {
  INGRESO: 'Ingreso',
  EGRESO: 'Egreso',
  TRANSFERENCIA: 'Transferencia',
  AJUSTE: 'Ajuste',
};

/**
 * Vista global de Movimientos (todas las Carteras) — la pestaña ya existía
 * en `financiero/layout.tsx` señalando acá, sin página todavía. Client
 * Component: mismo motivo que el resto de Financiero (`@Roles(...)` real).
 */
export default function MovimientosPage() {
  const [movimientos, setMovimientos] = useState<MovimientoFinanciero[] | null>(null);
  const { datos } = useDatosTesoreria();

  useEffect(() => {
    apiGet<MovimientoFinanciero[]>('/financiero/movimientos')
      .then(setMovimientos)
      .catch(() => setMovimientos([]));
  }, []);

  if (movimientos === null) return <ResumenTesoreria activa="movimientos" datos={datos} />;

  return (
    <div>
      {/* Rediseño 2026-12: mismo encabezado que el resto de Tesorería. */}
      <ResumenTesoreria activa="movimientos" datos={datos} />
      <div className={tesoreria.barra}>
        <h2>Todos los movimientos</h2>
        <span className={styles.subtitle}>Ingresos, egresos, transferencias y ajustes de todas las cuentas.</span>
      </div>

      {movimientos.length === 0 ? (
        <EmptyState icon={DollarSignIcon} title="Todavía no hay Movimientos" description="Registrá el primero desde una Cartera puntual." />
      ) : (
        <DataTable minWidth={760}>
          <colgroup>
            <col style={{ width: '12%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '20%' }} />
            <col />
            <col style={{ width: '14%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Cartera</th>
              <th>Concepto</th>
              <th className={dataTable.numerico}>Importe</th>
            </tr>
          </thead>
          <tbody>
            {movimientos.map((movimiento) => {
              const cartera = movimiento.carteraDestino ?? movimiento.carteraOrigen;
              return (
                <tr key={movimiento.id}>
                  <td>{formatDia(movimiento.fecha)}</td>
                  <td>
                    <Badge variant={VARIANTE_TIPO[movimiento.tipo]}>{ETIQUETA_TIPO[movimiento.tipo]}</Badge>
                  </td>
                  <td>{cartera ? <Link href={`/financiero/${cartera.id}`}>{cartera.nombre}</Link> : '—'}</td>
                  <td>{movimiento.concepto ?? movimiento.categoria?.etiqueta ?? '—'}</td>
                  <td className={dataTable.numerico}>{formatMonto(movimiento.importe, movimiento.moneda.codigo)}</td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

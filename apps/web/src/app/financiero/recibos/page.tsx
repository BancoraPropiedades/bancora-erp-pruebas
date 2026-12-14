'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { EstadoRecibo, ReciboResumen } from '@/shared/lib/api/types';
import { formatDia, formatMontoExacto } from '@/shared/lib/format';
import { CreditCardIcon } from '@/shared/lib/icons';
import { direccionRecibo, ESTADO_RECIBO, numeroRecibo } from '@/shared/lib/recibos';
import { Badge, Button, DataTable, dataTable, EmptyState } from '@/shared/ui';
import styles from '../financiero.module.css';

const VISTAS: { clave: EstadoRecibo | ''; etiqueta: string }[] = [
  { clave: '', etiqueta: 'Todos' },
  { clave: 'BORRADOR', etiqueta: 'Borradores' },
  { clave: 'EMITIDO', etiqueta: 'Sin cobrar' },
  { clave: 'COBRADO', etiqueta: 'Cobrados' },
  { clave: 'ANULADO', etiqueta: 'Anulados' },
];

/** Recibos de Tesorería (2026-12-14): lo que se le cobra a cada persona, con su comprobante. */
export default function RecibosPage() {
  const [vista, setVista] = useState<EstadoRecibo | ''>('');
  const [recibos, setRecibos] = useState<ReciboResumen[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    setRecibos(null);
    setError(null);
    apiGet<ReciboResumen[]>(`/financiero/recibos${vista ? `?estado=${vista}` : ''}`)
      .then((r) => vigente && setRecibos(r))
      .catch((err) => {
        if (vigente) setError(err instanceof Error ? err.message : 'No se pudieron cargar los recibos.');
      });
    return () => {
      vigente = false;
    };
  }, [vista]);

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Recibos</h1>
          <p className={styles.subtitle}>
            Alquiler, comisiones, depósitos y expensas en un solo comprobante. Al cobrarlo, la plata
            entra a la caja.
          </p>
        </div>
        <Button variant="primary" asChild>
          <Link href="/financiero/recibos/nuevo">Nuevo recibo</Link>
        </Button>
      </div>
      <nav className={styles.vistasCobro} aria-label="Qué mostrar">
        {VISTAS.map((v) => (
          <button
            key={v.clave}
            type="button"
            className={clsx(styles.vistaCobro, vista === v.clave && styles.vistaCobroActiva)}
            aria-pressed={vista === v.clave}
            onClick={() => setVista(v.clave)}
          >
            {v.etiqueta}
          </button>
        ))}
      </nav>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {recibos?.length === 0 && (
        <EmptyState
          icon={CreditCardIcon}
          title="No hay recibos para mostrar"
          description="Elegí una propiedad en Nuevo recibo: el alquiler y las cuotas pendientes aparecen solos."
        />
      )}
      {!!recibos?.length && <TablaRecibos recibos={recibos} />}
    </div>
  );
}

function TablaRecibos({ recibos }: { recibos: ReciboResumen[] }) {
  return (
    <DataTable minWidth={760}>
      <colgroup>
        <col style={{ width: '8rem' }} />
        <col style={{ width: '8rem' }} />
        <col />
        <col style={{ width: '24%' }} />
        <col style={{ width: '10rem' }} />
        <col style={{ width: '10rem' }} />
      </colgroup>
      <thead>
        <tr>
          <th>Recibo</th>
          <th>Fecha</th>
          <th>Quién paga</th>
          <th>Conceptos</th>
          <th>Estado</th>
          <th className={dataTable.numerico}>Total</th>
        </tr>
      </thead>
      <tbody>
        {recibos.map((r) => (
          <tr key={r.id}>
            <td>
              <Link href={`/financiero/recibos/${r.id}`}>{numeroRecibo(r.numero)}</Link>
            </td>
            <td>{formatDia(r.fecha)}</td>
            <td>
              {r.pagadorNombre}
              {r.propiedad && <span className={dataTable.secundario}>{direccionRecibo(r.propiedad)}</span>}
            </td>
            <td>{[...new Set(r.items.map((i) => i.concepto.etiqueta))].join(', ')}</td>
            <td>
              <Badge variant={ESTADO_RECIBO[r.estado].variante}>{ESTADO_RECIBO[r.estado].etiqueta}</Badge>
            </td>
            <td className={dataTable.numerico}>{formatMontoExacto(r.total, r.moneda.codigo)}</td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}

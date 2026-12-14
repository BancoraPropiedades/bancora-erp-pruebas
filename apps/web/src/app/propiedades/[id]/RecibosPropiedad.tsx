'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { ReciboResumen } from '@/shared/lib/api/types';
import { formatDia, formatMontoExacto } from '@/shared/lib/format';
import { ESTADO_RECIBO, numeroRecibo } from '@/shared/lib/recibos';
import { Badge, Card } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/** Recibos de la propiedad, en la pestaña Alquiler (2026-12-14). Solo para quienes ven Tesorería. */
export function RecibosPropiedad({ propiedadId }: { propiedadId: string }) {
  const { roles } = useSession();
  const puedeVer = roles.some((r) => ['administrador', 'administracion_contable'].includes(r));
  const [recibos, setRecibos] = useState<ReciboResumen[] | null>(null);

  useEffect(() => {
    if (!puedeVer) return;
    apiGet<ReciboResumen[]>(`/financiero/recibos?propiedadId=${propiedadId}`)
      .then(setRecibos)
      .catch(() => setRecibos(null));
  }, [propiedadId, puedeVer]);

  if (!puedeVer) return null;
  return (
    <Card title="Recibos">
      {recibos?.length === 0 && <p className={styles.ayudaSuave}>Todavía no se hizo ninguno.</p>}
      {!!recibos?.length && (
        <ul className={styles.cobrosLista}>
          {recibos.slice(0, 12).map((r) => (
            <li key={r.id} className={styles.cobroItem}>
              <span>
                <Link href={`/financiero/recibos/${r.id}`}>{numeroRecibo(r.numero)}</Link> · {formatDia(r.fecha)} ·{' '}
                {r.pagadorNombre} · {[...new Set(r.items.map((i) => i.concepto.etiqueta))].join(', ')}
              </span>
              <span>
                {formatMontoExacto(r.total, r.moneda.codigo)}{' '}
                <Badge variant={ESTADO_RECIBO[r.estado].variante}>{ESTADO_RECIBO[r.estado].etiqueta}</Badge>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p>
        <Link href={`/financiero/recibos/nuevo?propiedad=${propiedadId}`}>+ Hacer un recibo</Link>
      </p>
    </Card>
  );
}

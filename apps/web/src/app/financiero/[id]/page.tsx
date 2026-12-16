'use client';

import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeftIcon, DollarSignIcon } from '@/shared/lib/icons';
import { ApiError, apiGet } from '@/shared/lib/api/client';
import type { Cartera, MovimientoFinanciero } from '@/shared/lib/api/types';
import { formatDia, formatMonto } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { Badge, DataTable, dataTable, EmptyState } from '@/shared/ui';
import { RegistrarMovimientoButton } from './RegistrarMovimientoButton';
import { RegistrarTransferenciaButton } from './RegistrarTransferenciaButton';
import styles from '../financiero.module.css';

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

/** Signo del importe de un Movimiento respecto de ESTA Cartera puntual — una transferencia resta del lado origen y suma del lado destino, nunca ambos a la vez (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección C). */
function signo(movimiento: MovimientoFinanciero, carteraId: string): '+' | '−' {
  return movimiento.carteraDestinoId === carteraId ? '+' : '−';
}

/**
 * Client Component (feat/auth-mvp) — mismo motivo que `app/financiero/page.tsx`:
 * Financiero exige `@Roles(...)` real y la cookie `HttpOnly` de sesión
 * solo la adjunta el navegador. Mismo JSX/CSS que el Server Component
 * anterior, sin rediseño; solo cambia de dónde viene el dato.
 */
export default function CarteraDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [cartera, setCartera] = useState<Cartera | null>(null);
  const [movimientos, setMovimientos] = useState<MovimientoFinanciero[] | null>(null);
  const [otrasCarteras, setOtrasCarteras] = useState<Cartera[]>([]);
  const [noEncontrada, setNoEncontrada] = useState(false);

  const recargar = useCallback(() => {
    apiGet<Cartera>(`/financiero/carteras/${id}`)
      .then(setCartera)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setNoEncontrada(true);
      });
    apiGet<MovimientoFinanciero[]>(`/financiero/movimientos?carteraId=${id}`)
      .then(setMovimientos)
      .catch(() => setMovimientos([]));
    apiGet<Cartera[]>('/financiero/carteras')
      .then((data) => setOtrasCarteras(data.filter((c) => c.id !== id && c.estado === 'ACTIVA')))
      .catch(() => setOtrasCarteras([]));
  }, [id]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  if (noEncontrada) notFound();
  if (!cartera || movimientos === null) return null;

  return (
    <div>
      <Link href="/financiero/cuentas" className={`${styles.subtitle} ${styles.volver}`}>
        <ChevronLeftIcon /> Volver a Cuentas
      </Link>

      <div className={styles.header} style={{ marginTop: '0.75rem' }}>
        <div>
          <h1>{cartera.nombre}</h1>
          <p className={styles.subtitle}>
            {cartera.ambito === 'EMPRESARIAL' ? 'Empresarial' : `Personal — ${cartera.contacto?.nombreCompleto ?? '—'}`} ·{' '}
            {cartera.tipo.etiqueta} ·{' '}
            <Badge variant={varianteEstado(cartera.estado.toLowerCase())}>{cartera.estado === 'ACTIVA' ? 'Activa' : 'Inactiva'}</Badge>
          </p>
        </div>
      </div>

      <div className={styles.saldoHero}>
        <span className={styles.saldoValor}>{formatMonto(cartera.saldo)}</span>
        <span className={styles.saldoMoneda}>{cartera.moneda.etiqueta} — saldo calculado en vivo, nunca guardado</span>
      </div>

      {cartera.estado === 'ACTIVA' && (
        <div className={styles.actionsRow}>
          <RegistrarMovimientoButton cartera={cartera} tipo="INGRESO" onRegistrado={recargar} />
          <RegistrarMovimientoButton cartera={cartera} tipo="EGRESO" onRegistrado={recargar} />
          <RegistrarTransferenciaButton cartera={cartera} otrasCarteras={otrasCarteras} onRegistrada={recargar} />
        </div>
      )}

      <section>
        <h2 className={styles.seccionTitulo}>Movimientos</h2>
        {movimientos.length === 0 ? (
          <EmptyState
            icon={DollarSignIcon}
            title="Todavía no hay Movimientos"
            description="Esta Cartera no tiene ningún ingreso, egreso ni transferencia registrado."
          />
        ) : (
          <DataTable minWidth={760}>
            <colgroup>
              <col style={{ width: '12%' }} />
              <col style={{ width: '12%' }} />
              <col />
              <col style={{ width: '22%' }} />
              <col style={{ width: '14%' }} />
            </colgroup>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tipo</th>
                <th>Concepto</th>
                <th>Contraparte</th>
                <th className={dataTable.numerico}>Importe</th>
              </tr>
            </thead>
            <tbody>
              {movimientos.map((movimiento) => {
                const fueCorregido = movimiento.correcciones.length > 0;
                const esCorrectivo = Boolean(movimiento.ajustaMovimiento);
                const contraparte =
                  movimiento.tipo === 'TRANSFERENCIA'
                    ? movimiento.carteraDestinoId === id
                      ? movimiento.carteraOrigen?.nombre
                      : movimiento.carteraDestino?.nombre
                    : (movimiento.categoria?.etiqueta ?? movimiento.contacto?.nombreCompleto ?? '—');
                return (
                  <tr key={movimiento.id}>
                    <td>{formatDia(movimiento.fecha)}</td>
                    <td>
                      <Badge variant={VARIANTE_TIPO[movimiento.tipo]}>{ETIQUETA_TIPO[movimiento.tipo]}</Badge>
                    </td>
                    <td>
                      <span className={fueCorregido ? styles.corregida : undefined}>{movimiento.concepto ?? '—'}</span>
                      {fueCorregido && <div className={styles.correctivoNota}>Corregido — ver Movimiento posterior</div>}
                      {esCorrectivo && <div className={styles.correctivoNota}>Corrige un Movimiento anterior</div>}
                    </td>
                    <td>{contraparte ?? '—'}</td>
                    <td className={dataTable.numerico}>
                      {signo(movimiento, id)} {formatMonto(movimiento.importe, movimiento.moneda.codigo)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        )}
      </section>
    </div>
  );
}

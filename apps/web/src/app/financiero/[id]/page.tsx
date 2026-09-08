import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeftIcon, DollarSignIcon } from '@/shared/lib/icons';
import { ApiError, apiGet } from '@/shared/lib/api/client';
import type { Cartera, MovimientoFinanciero } from '@/shared/lib/api/types';
import { formatFecha, formatMonto } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { Badge, Card, EmptyState } from '@/shared/ui';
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

export default async function CarteraDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let cartera: Cartera;
  try {
    cartera = await apiGet<Cartera>(`/financiero/carteras/${id}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  const movimientos = await apiGet<MovimientoFinanciero[]>(`/financiero/movimientos?carteraId=${id}`);
  const otrasCarteras = (await apiGet<Cartera[]>('/financiero/carteras')).filter(
    (c) => c.id !== id && c.estado === 'ACTIVA',
  );

  return (
    <div>
      <Link href="/financiero" className={styles.subtitle}>
        <ChevronLeftIcon /> Volver a Tesorería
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
          <RegistrarMovimientoButton cartera={cartera} tipo="INGRESO" />
          <RegistrarMovimientoButton cartera={cartera} tipo="EGRESO" />
          <RegistrarTransferenciaButton cartera={cartera} otrasCarteras={otrasCarteras} />
        </div>
      )}

      <Card title="Movimientos">
        {movimientos.length === 0 ? (
          <EmptyState
            icon={DollarSignIcon}
            title="Todavía no hay Movimientos"
            description="Esta Cartera no tiene ningún ingreso, egreso ni transferencia registrado."
          />
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tipo</th>
                <th>Concepto</th>
                <th>Contraparte</th>
                <th className={styles.numeric}>Importe</th>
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
                    <td>{formatFecha(movimiento.fecha)}</td>
                    <td>
                      <Badge variant={VARIANTE_TIPO[movimiento.tipo]}>{ETIQUETA_TIPO[movimiento.tipo]}</Badge>
                    </td>
                    <td>
                      <span className={fueCorregido ? styles.corregida : undefined}>{movimiento.concepto ?? '—'}</span>
                      {fueCorregido && <div className={styles.correctivoNota}>Corregido — ver Movimiento posterior</div>}
                      {esCorrectivo && <div className={styles.correctivoNota}>Corrige un Movimiento anterior</div>}
                    </td>
                    <td>{contraparte ?? '—'}</td>
                    <td className={styles.numeric}>
                      {signo(movimiento, id)} {formatMonto(movimiento.importe, movimiento.moneda.codigo)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

export const dynamic = 'force-dynamic';

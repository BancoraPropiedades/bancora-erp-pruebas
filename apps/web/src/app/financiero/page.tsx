'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { DollarSignIcon } from '@/shared/lib/icons';
import { apiGet } from '@/shared/lib/api/client';
import type { Cartera } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { Badge, Card, EmptyState, Stat, StatStrip } from '@/shared/ui';
import { NuevaCarteraButton } from './NuevaCarteraButton';
import styles from './financiero.module.css';

/**
 * Tesorería — Slice 1 del dominio Financiero
 * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md): Cartera + Movimiento
 * Financiero.
 *
 * Client Component (feat/auth-mvp): Financiero es el primer dominio con
 * `@Roles(...)` real — ya no hay ningún endpoint `@Public()` acá — y la
 * cookie `HttpOnly` de sesión solo la adjunta el navegador en un fetch
 * hecho desde él mismo (`credentials: 'include'`, ver `client.ts`), nunca
 * en un fetch server-side del proceso de Next.js. Antes de esta tarea era
 * un Server Component con `apiGet` directo; el fetch se movió a un
 * `useEffect` para correr en el navegador — mismo JSX/CSS que antes, sin
 * rediseño (docs — "no rediseñar todavía").
 */
export default function FinancieroPage() {
  const [carteras, setCarteras] = useState<Cartera[] | null>(null);

  const recargar = useCallback(() => {
    apiGet<Cartera[]>('/financiero/carteras')
      .then(setCarteras)
      .catch(() => setCarteras([]));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  if (carteras === null) return null;

  if (carteras.length === 0) {
    return (
      <div>
        <div className={styles.header}>
          <div>
            <h1>Tesorería</h1>
            <p className={styles.subtitle}>Carteras y Movimientos Financieros — el saldo siempre se calcula, nunca se guarda.</p>
          </div>
          <NuevaCarteraButton onCreada={recargar} />
        </div>
        <EmptyState
          icon={DollarSignIcon}
          title="Todavía no hay ninguna Cartera"
          description="Creá la primera Cartera (una cuenta bancaria, una caja) para empezar a registrar ingresos, egresos y transferencias."
        />
      </div>
    );
  }

  const empresariales = carteras.filter((c) => c.ambito === 'EMPRESARIAL');
  const personales = carteras.filter((c) => c.ambito === 'PERSONAL');
  const saldoTotalEmpresarial = empresariales.reduce((acc, c) => acc + Number(c.saldo), 0);

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Tesorería</h1>
          <p className={styles.subtitle}>Carteras y Movimientos Financieros — el saldo siempre se calcula, nunca se guarda.</p>
        </div>
        <NuevaCarteraButton onCreada={recargar} />
      </div>

      <StatStrip>
        <Stat value={carteras.length} label="Carteras" />
        <Stat value={empresariales.length} label="Empresariales" />
        <Stat value={personales.length} label="Personales" />
        <Stat value={formatMonto(saldoTotalEmpresarial)} label="Saldo empresarial (suma simple, monedas mezcladas)" />
      </StatStrip>

      <Card>
        <table className={styles.table}>
          <colgroup>
            <col />
            <col style={{ width: '12%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '20%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '15%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Cartera</th>
              <th>Ámbito</th>
              <th>Tipo</th>
              <th>Titular</th>
              <th>Estado</th>
              <th className={styles.numeric}>Saldo</th>
            </tr>
          </thead>
          <tbody>
            {carteras.map((cartera) => (
              <tr key={cartera.id}>
                <td>
                  <Link href={`/financiero/${cartera.id}`}>{cartera.nombre}</Link>
                </td>
                <td>{cartera.ambito === 'EMPRESARIAL' ? 'Empresarial' : 'Personal'}</td>
                <td>{cartera.tipo.etiqueta}</td>
                <td>{cartera.contacto?.nombreCompleto ?? '—'}</td>
                <td>
                  <Badge variant={varianteEstado(cartera.estado.toLowerCase())}>
                    {cartera.estado === 'ACTIVA' ? 'Activa' : 'Inactiva'}
                  </Badge>
                </td>
                <td className={styles.numeric}>{formatMonto(cartera.saldo, cartera.moneda.codigo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

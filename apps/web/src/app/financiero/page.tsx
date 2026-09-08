import Link from 'next/link';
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
 * Financiero. Reemplaza el EmptyState genérico que tenía esta ruta —
 * Cobranzas/Liquidaciones siguen sin implementar y no se anticipan acá.
 */
export default async function FinancieroPage() {
  const carteras = await apiGet<Cartera[]>('/financiero/carteras');

  if (carteras.length === 0) {
    return (
      <div>
        <div className={styles.header}>
          <div>
            <h1>Tesorería</h1>
            <p className={styles.subtitle}>Carteras y Movimientos Financieros — el saldo siempre se calcula, nunca se guarda.</p>
          </div>
          <NuevaCarteraButton />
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
        <NuevaCarteraButton />
      </div>

      <StatStrip>
        <Stat value={carteras.length} label="Carteras" />
        <Stat value={empresariales.length} label="Empresariales" />
        <Stat value={personales.length} label="Personales" />
        <Stat value={formatMonto(saldoTotalEmpresarial)} label="Saldo empresarial (suma simple, monedas mezcladas)" />
      </StatStrip>

      <Card>
        <table className={styles.table}>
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

export const dynamic = 'force-dynamic';

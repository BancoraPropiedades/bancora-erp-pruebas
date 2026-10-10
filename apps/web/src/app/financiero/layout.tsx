'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import styles from './financiero.module.css';

const SUBRUTAS = ['/financiero/movimientos', '/financiero/cobranzas', '/financiero/gastos', '/financiero/liquidaciones'];

const TABS = [
  { href: '/financiero', label: 'Carteras' },
  { href: '/financiero/movimientos', label: 'Movimientos' },
  { href: '/financiero/cobranzas', label: 'Cobranzas' },
  { href: '/financiero/gastos', label: 'Gastos' },
  { href: '/financiero/liquidaciones', label: 'Liquidaciones' },
];

/**
 * Workspace Financiero — Slices 1-3: Cartera + Movimiento Financiero,
 * Cobranza, Gasto (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_{1,2,3}.md).
 * La identidad de quien escribe viene de la sesión real (`useSession()`,
 * feat/auth-mvp) — ya no hace falta envolver el Workspace en nada acá.
 *
 * "Carteras" vive en `/financiero` (la raíz) y también cubre el detalle de
 * una Cartera puntual (`/financiero/[id]`) — se marca activa cuando la ruta
 * no matchea ninguna de las otras tres pestañas.
 */
export default function FinancieroLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const enSubruta = SUBRUTAS.some((r) => pathname.startsWith(r));

  return (
    <>
      <nav className={styles.tabs}>
        {TABS.map((tab) => {
          const activa = tab.href === '/financiero' ? !enSubruta : pathname.startsWith(tab.href);
          return (
            <Link key={tab.href} href={tab.href} className={activa ? styles.tabActive : styles.tab}>
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </>
  );
}

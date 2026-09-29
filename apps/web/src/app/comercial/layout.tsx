'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import styles from './comercial.module.css';

const TABS = [
  { href: '/comercial', label: 'Panel' },
  { href: '/comercial/leads', label: 'Leads' },
];

/**
 * Workspace Comercial — CRM (docs/00_PROJECT_VISION.md §8.1, módulo 14).
 * La identidad de quien escribe viene de la sesión real (`useSession()`,
 * feat/auth-mvp) — ya no hace falta envolver el Workspace en nada acá.
 */
export default function ComercialLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <>
      <nav className={styles.tabs}>
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={pathname === tab.href ? styles.tabActive : styles.tab}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}

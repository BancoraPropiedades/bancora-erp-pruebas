'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ActorProvider } from '@/shared/lib/api/actor';
import { ActorBar } from '@/shared/ui';
import styles from './comercial.module.css';

const TABS = [
  { href: '/comercial', label: 'Panel' },
  { href: '/comercial/leads', label: 'Leads' },
];

/**
 * Workspace Comercial — CRM (docs/00_PROJECT_VISION.md §8.1, módulo 14).
 * `ActorProvider` envuelve todo el Workspace: cualquier pantalla de acá
 * puede escribir (crear Lead, cambiar estado, confirmar un campo) y
 * necesita saber "actuando como quién" (ver `shared/lib/api/actor.tsx`).
 */
export default function ComercialLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <ActorProvider>
      <ActorBar />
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
    </ActorProvider>
  );
}

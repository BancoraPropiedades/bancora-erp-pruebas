'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import styles from './operacion-inmobiliaria.module.css';

const SUBRUTAS = ['/operacion-inmobiliaria/propiedades', '/operacion-inmobiliaria/ofertas'];

const TABS = [
  { href: '/operacion-inmobiliaria', label: 'Resumen' },
  { href: '/operacion-inmobiliaria/propiedades', label: 'Propiedades' },
  { href: '/operacion-inmobiliaria/ofertas', label: 'Ofertas' },
];

/**
 * Workspace Operación Inmobiliaria — Propiedades y Ofertas
 * (docs/01_5_DOMAIN_MODEL.md v1.4). La identidad de quien escribe viene de
 * la sesión real (`useSession()`, feat/auth-mvp) — ya no hace falta
 * envolver el Workspace en nada acá.
 *
 * Mismo patrón de pestañas que `financiero/layout.tsx`: "Resumen" vive en
 * la raíz y también cubre el detalle de una Propiedad u Oferta puntual
 * (`[id]`) cuando no matchea ninguna de las otras dos pestañas.
 */
export default function OperacionInmobiliariaLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const enSubruta = SUBRUTAS.some((r) => pathname.startsWith(r));

  return (
    <>
      <nav className={styles.tabs}>
        {TABS.map((tab) => {
          const activa = tab.href === '/operacion-inmobiliaria' ? !enSubruta : pathname.startsWith(tab.href);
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

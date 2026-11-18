'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useSession } from '@/shared/lib/api/session';
import { areaDeRuta, pestanaDeRuta, puedeVer } from '@/shared/config/domains';
import styles from './SectionTabs.module.css';

/**
 * Segundo nivel de la navegación: las pestañas del área actual, arriba de
 * la página (revisión del 2026-11-17). Las mismas en todas las áreas; salen
 * de `NAV_AREAS`. En el celular se deslizan de costado y la activa queda a
 * la vista.
 */
export function SectionTabs() {
  const pathname = usePathname();
  const { roles } = useSession();
  const navRef = useRef<HTMLElement>(null);
  const area = areaDeRuta(pathname);
  const tabs = area?.tabs.filter((t) => puedeVer(t.roles, roles)) ?? [];
  const activa = area ? pestanaDeRuta(area, pathname) : undefined;

  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activa?.slug]);

  if (!area || tabs.length < 2) return null;

  return (
    <nav ref={navRef} className={styles.tabs} aria-label={area.label}>
      {tabs.map((tab) => {
        const esActiva = tab.slug === activa?.slug;
        return (
          <Link
            key={tab.slug}
            href={tab.route}
            className={clsx(styles.tab, esActiva && styles.activa)}
            aria-current={esActiva ? 'page' : undefined}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

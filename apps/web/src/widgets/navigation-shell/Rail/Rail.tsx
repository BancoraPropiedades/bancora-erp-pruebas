'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from '@/shared/lib/api/session';
import { NAV_AREAS, areaDeRuta, puedeVer } from '@/shared/config/domains';
import styles from './Rail.module.css';

/**
 * Barra lateral (revisión del 2026-11-17, opción elegida por el usuario):
 * íconos fijos con el nombre abajo, siempre legibles, sin desplegables ni
 * expansión al pasar el mouse. Solo las áreas (`NAV_AREAS`); el segundo
 * nivel son las pestañas de cada página (`SectionTabs`). Solo escritorio:
 * en el celular manda la barra inferior (`MobileNav`).
 */
export function Rail() {
  const pathname = usePathname();
  const { roles } = useSession();
  const activa = areaDeRuta(pathname);

  return (
    <aside className={styles.rail}>
      <Link href="/" className={styles.brand} title="Ir al Inicio">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG de marca servido tal cual, sin optimización de next/image */}
        <img src="/brand/logo-mark-gold.svg" alt="Bancora Propiedades — Inicio" width={34} height={34} />
      </Link>

      <nav className={styles.nav} aria-label="Áreas">
        {NAV_AREAS.filter((a) => puedeVer(a.roles, roles)).map((area) => {
          const Icon = area.icon;
          const esActiva = area.slug === activa?.slug;
          return (
            <Link
              key={area.slug}
              href={area.route}
              className={clsx(styles.item, esActiva && styles.activa)}
              aria-current={esActiva ? 'page' : undefined}
            >
              <Icon aria-hidden />
              <span className={styles.label}>{area.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { useRailPin } from '@/features/rail-pin/useRailPin';
import { useSession } from '@/shared/lib/api/session';
import { DOMAIN_NAV_ITEMS, HOME_NAV_ITEM, REPORTS_NAV_ITEM } from '@/shared/config/domains';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '@/shared/lib/icons';
import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './Rail.module.css';

export interface RailProps {
  mobileOpen: boolean;
}

/**
 * Riel de navegación (docs/00_5_PRODUCT_PHILOSOPHY.md §5, §10): íconos
 * únicamente por defecto, se expande al pasar el mouse o al fijarlo. El
 * botón de fijado vive dentro del propio riel — no en el header — porque
 * un botón externo quedaría tapado cuando el riel se expande sobre el
 * contenido (lección del prototipo).
 */
export function Rail({ mobileOpen }: RailProps) {
  const { pinned, toggle } = useRailPin();
  const pathname = usePathname();
  const { roles } = useSession();
  const allItems = [HOME_NAV_ITEM, ...DOMAIN_NAV_ITEMS, REPORTS_NAV_ITEM];

  // Un ítem con hijos arranca expandido si la ruta actual ya está adentro
  // — así "Comercial" se ve abierto al entrar directo a /comercial/leads/x,
  // por ejemplo, en vez de esconder dónde estás parado.
  const grupoActivoInicial = useMemo(
    () => allItems.find((item) => item.children?.some((child) => pathname.startsWith(child.route)))?.slug,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [expandido, setExpandido] = useState<Set<string>>(() => new Set(grupoActivoInicial ? [grupoActivoInicial] : []));

  function toggleGrupo(slug: string) {
    setExpandido((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  return (
    <aside
      className={clsx(styles.rail, pinned && styles.pinned, mobileOpen && styles.mobileOpen)}
    >
      <div className={styles.brand}>
        {/* El logo lleva al Inicio, como en cualquier sitio. */}
        <Link href="/" className={styles.brandLink} title="Ir al Inicio">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG de marca servido tal cual, sin optimización de next/image */}
          <img src="/brand/logo-mark-gold.svg" alt="" width={34} height={34} className={styles.mark} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-white.svg" alt="Bancora Propiedades — Inicio" width={82} height={20} className={styles.wordmark} />
        </Link>
        <button
          type="button"
          className={styles.pinBtn}
          onClick={toggle}
          aria-pressed={pinned}
          title={pinned ? 'Dejar de fijar' : 'Fijar menú expandido'}
        >
          {pinned ? <ChevronLeftIcon /> : <ChevronRightIcon />}
        </button>
      </div>

      <nav className={styles.nav}>
        {allItems.map((item) => {
          const Icon = item.icon;
          // "/" es prefijo de todas las rutas: Inicio solo se marca activo en la ruta exacta.
          const enRuta = item.route === '/' ? pathname === '/' : pathname.startsWith(item.route);
          const active = enRuta && !item.children?.some((c) => pathname.startsWith(c.route));
          const abierto = expandido.has(item.slug);
          return (
            <div key={item.slug}>
              <div className={clsx(styles.navItem, active && styles.active)}>
                <Link href={item.route} className={styles.navItemLink}>
                  <Icon />
                  <span className={styles.navLabel}>{item.label}</span>
                </Link>
                {item.children && (
                  <button
                    type="button"
                    className={clsx(styles.expandBtn, abierto && styles.expandBtnOpen)}
                    onClick={() => toggleGrupo(item.slug)}
                    aria-expanded={abierto}
                    aria-label={abierto ? `Contraer ${item.label}` : `Expandir ${item.label}`}
                  >
                    <ChevronDownIcon />
                  </button>
                )}
              </div>
              {item.children && abierto && (
                <div className={styles.subNav}>
                  {item.children
                    .filter((child) => !child.roles || child.roles.some((r) => roles.includes(r)))
                    .map((child) => {
                    const childActive = pathname.startsWith(child.route);
                    return (
                      <Link
                        key={child.slug}
                        href={child.route}
                        className={clsx(styles.subNavItem, childActive && styles.active)}
                      >
                        <span className={styles.navLabel}>{child.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className={styles.foot}>Bancora Propiedades © 2026</div>
    </aside>
  );
}

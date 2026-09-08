'use client';

import { useRailPin } from '@/features/rail-pin/useRailPin';
import { DOMAIN_NAV_ITEMS, REPORTS_NAV_ITEM } from '@/shared/config/domains';
import { ChevronLeftIcon, ChevronRightIcon } from '@/shared/lib/icons';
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
  const allItems = [...DOMAIN_NAV_ITEMS, REPORTS_NAV_ITEM];

  return (
    <aside
      className={clsx(styles.rail, pinned && styles.pinned, mobileOpen && styles.mobileOpen)}
    >
      <div className={styles.brand}>
        <div className={styles.mark}>BP</div>
        <div className={styles.wordmark}>
          <b>Bancora</b>
          <span>Propiedades</span>
        </div>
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
          const active = pathname.startsWith(item.route);
          return (
            <Link
              key={item.slug}
              href={item.route}
              className={clsx(styles.navItem, active && styles.active)}
            >
              <Icon />
              <span className={styles.navLabel}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className={styles.foot}>Bancora Propiedades © 2026</div>
    </aside>
  );
}

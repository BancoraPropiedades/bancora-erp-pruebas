'use client';

import clsx from 'clsx';
import styles from './Tabs.module.css';

export interface TabItem {
  key: string;
  label: string;
}

export interface TabsProps {
  tabs: TabItem[];
  active: string;
  onChange: (key: string) => void;
}

/**
 * Barra de pestañas horizontal, con scroll propio en mobile (nunca debe
 * forzar overflow horizontal de la página). Controlado por el padre: no
 * posee estado propio, solo notifica el cambio.
 */
export function Tabs({ tabs, active, onChange }: TabsProps) {
  return (
    <div className={styles.tabs} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={tab.key === active}
          className={clsx(styles.tab, tab.key === active && styles.active)}
          onClick={() => onChange(tab.key)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

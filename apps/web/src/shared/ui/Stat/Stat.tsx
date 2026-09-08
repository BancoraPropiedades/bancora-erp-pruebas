import clsx from 'clsx';
import type { ReactNode } from 'react';
import styles from './Stat.module.css';

export function StatStrip({ children }: { children: ReactNode }) {
  return <div className={styles.strip}>{children}</div>;
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className={styles.stat}>
      <div className={clsx(styles.value, 'tnum')}>{value}</div>
      <div className={styles.label}>{label}</div>
    </div>
  );
}

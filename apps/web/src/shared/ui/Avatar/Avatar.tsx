import clsx from 'clsx';
import styles from './Avatar.module.css';

export interface AvatarProps {
  /** Nombre completo — se muestran las iniciales. */
  name: string;
  size?: 'sm' | 'md';
  className?: string;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

/** Marca de identidad tipo "índice" (cuadrada, no circular) — ver docs/00_5_PRODUCT_PHILOSOPHY.md. */
export function Avatar({ name, size = 'md', className }: AvatarProps) {
  return (
    <span className={clsx(styles.avatar, styles[size], className)} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

import clsx from 'clsx';
import type { HTMLAttributes } from 'react';
import styles from './Badge.module.css';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

/**
 * Indicador de estado (punto + texto), nunca "gomita" saturada
 * (docs/00_5_PRODUCT_PHILOSOPHY.md §14.1). Las variantes son semánticas
 * (éxito/alerta/peligro/información/neutral) — nunca nombradas por un
 * color de marca, para que el componente siga teniendo sentido aunque
 * cambie la marca.
 */
export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  return <span className={clsx(styles.badge, styles[variant], className)} {...props} />;
}

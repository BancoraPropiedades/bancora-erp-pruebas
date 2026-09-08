import clsx from 'clsx';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import styles from './IconButton.module.css';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Muestra un punto indicador (ej. notificaciones sin leer). */
  showDot?: boolean;
  label: string;
}

/** Botón de solo ícono para barras de herramientas (topbar, filas de tabla). */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, showDot = false, label, children, ...props }, ref) => (
    <span className={styles.wrap}>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        title={label}
        className={clsx(styles.iconButton, className)}
        {...props}
      >
        {children}
      </button>
      {showDot && <span className={styles.dot} aria-hidden="true" />}
    </span>
  ),
);
IconButton.displayName = 'IconButton';

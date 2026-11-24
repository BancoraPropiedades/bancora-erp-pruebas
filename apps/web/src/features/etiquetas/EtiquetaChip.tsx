import clsx from 'clsx';
import type { ReactNode } from 'react';
import styles from './etiquetas.module.css';

const COLORES = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'] as const;

/** Color fijo por etiqueta (2026-11-24): siempre el mismo para el mismo código, sin tener que elegirlo. */
export function colorEtiqueta(codigo: string): string {
  let h = 0;
  for (const ch of codigo) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return styles[COLORES[h % COLORES.length]!]!;
}

/** Una etiqueta de contacto, con su color (y una ✕ si se puede sacar). */
export function EtiquetaChip({
  codigo,
  children,
  onQuitar,
  className,
}: {
  codigo: string;
  children: ReactNode;
  onQuitar?: () => void;
  className?: string;
}) {
  return (
    <span className={clsx(styles.chip, colorEtiqueta(codigo), className)}>
      {children}
      {onQuitar && (
        <button
          type="button"
          className={styles.quitar}
          onClick={onQuitar}
          aria-label={`Sacar la etiqueta ${String(children)}`}
        >
          ×
        </button>
      )}
    </span>
  );
}

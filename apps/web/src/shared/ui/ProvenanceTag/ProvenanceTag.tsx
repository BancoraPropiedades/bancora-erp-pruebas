'use client';

import type { OrigenDato } from '@/shared/lib/api/types';
import { Badge, type BadgeVariant } from '../Badge/Badge';
import styles from './ProvenanceTag.module.css';

const ETIQUETA: Record<OrigenDato, string> = {
  HUMAN_CONFIRMED: 'Confirmado',
  IMPORTED: 'Importado',
  AI_EXTRACTED: 'Extraído por IA',
  AI_INFERRED: 'Inferido por IA',
  PENDING: 'Pendiente',
};

const VARIANTE: Record<OrigenDato, BadgeVariant> = {
  HUMAN_CONFIRMED: 'success',
  IMPORTED: 'info',
  AI_EXTRACTED: 'warning',
  AI_INFERRED: 'warning',
  PENDING: 'neutral',
};

/**
 * Marca visual de proveniencia de un dato (docs/00_5_PRODUCT_PHILOSOPHY.md
 * §18.6): nunca debe verse como un dato confirmado uno que no lo es. Usa
 * las mismas variantes semánticas de `Badge`, nunca un color inventado.
 * `onConfirmar` solo se pasa cuando el origen no es ya HUMAN_CONFIRMED —
 * es la única transición manual permitida (docs/00_6_DATA_PHILOSOPHY.md §18.6).
 */
export function ProvenanceTag({ origen, onConfirmar }: { origen: OrigenDato; onConfirmar?: () => void }) {
  return (
    <span className={styles.wrap}>
      <Badge variant={VARIANTE[origen]}>{ETIQUETA[origen]}</Badge>
      {origen !== 'HUMAN_CONFIRMED' && onConfirmar ? (
        <button type="button" className={styles.confirmar} onClick={onConfirmar}>
          Confirmar
        </button>
      ) : null}
    </span>
  );
}

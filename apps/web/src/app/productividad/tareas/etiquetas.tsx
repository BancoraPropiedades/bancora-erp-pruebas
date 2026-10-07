'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { EtiquetaTarea, EtiquetaTareaResumen } from '@/shared/lib/api/types';
import styles from '../productividad.module.css';

/**
 * Etiquetas de Tarea (2026-10-07): catálogo compartido, cada una con su
 * color. Paleta sugerida al crear — colores bien distintos entre sí y
 * legibles como tinte sobre el fondo claro u oscuro; se admite cualquier otro.
 */
export const PALETA_ETIQUETAS: { color: string; nombre: string }[] = [
  { color: '#c62828', nombre: 'Rojo' },
  { color: '#ef6c00', nombre: 'Naranja' },
  { color: '#f9a825', nombre: 'Amarillo' },
  { color: '#2e7d32', nombre: 'Verde' },
  { color: '#00897b', nombre: 'Turquesa' },
  { color: '#1565c0', nombre: 'Azul' },
  { color: '#3949ab', nombre: 'Índigo' },
  { color: '#6a1b9a', nombre: 'Violeta' },
  { color: '#ad1457', nombre: 'Rosa' },
  { color: '#6d4c41', nombre: 'Marrón' },
  { color: '#546e7a', nombre: 'Gris' },
];

export function useEtiquetasTarea() {
  const [etiquetas, setEtiquetas] = useState<EtiquetaTarea[]>([]);
  const recargar = useCallback(() => {
    apiGet<EtiquetaTarea[]>('/etiquetas-tarea')
      .then(setEtiquetas)
      .catch(() => setEtiquetas([]));
  }, []);
  useEffect(() => {
    recargar();
  }, [recargar]);
  return { etiquetas, recargar };
}

/** Píldora con el color de la etiqueta como tinte: se lee igual en tema claro y oscuro. */
export function EtiquetaChip({
  etiqueta,
  activa,
  onClick,
  sufijo,
}: {
  etiqueta: Pick<EtiquetaTareaResumen, 'nombre' | 'color' | 'descripcion'>;
  /** Solo en chips clicables (filtro, selector). */
  activa?: boolean;
  onClick?: () => void;
  sufijo?: string;
}) {
  const estilo = { '--etiqueta': etiqueta.color } as React.CSSProperties;
  const contenido = (
    <>
      <span className={styles.etiquetaPunto} aria-hidden />
      {etiqueta.nombre}
      {sufijo && <span className={styles.etiquetaSufijo}>{sufijo}</span>}
    </>
  );
  if (!onClick) {
    return (
      <span className={styles.etiqueta} style={estilo} title={etiqueta.descripcion ?? undefined}>
        {contenido}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={styles.etiqueta}
      data-activa={activa ? 'true' : 'false'}
      aria-pressed={activa}
      style={estilo}
      title={etiqueta.descripcion ?? undefined}
      onClick={onClick}
    >
      {contenido}
    </button>
  );
}

/** Elegir varias etiquetas: cada chip se prende o apaga. */
export function SelectorEtiquetas({
  etiquetas,
  seleccion,
  onChange,
}: {
  etiquetas: EtiquetaTareaResumen[];
  seleccion: string[];
  onChange: (ids: string[]) => void;
}) {
  if (etiquetas.length === 0) {
    return <p className={styles.rowMetaSmall}>Todavía no hay etiquetas. Un administrador las crea desde “Etiquetas”.</p>;
  }
  return (
    <div className={styles.etiquetas}>
      {etiquetas.map((e) => {
        const activa = seleccion.includes(e.id);
        return (
          <EtiquetaChip
            key={e.id}
            etiqueta={e}
            activa={activa}
            onClick={() => onChange(activa ? seleccion.filter((id) => id !== e.id) : [...seleccion, e.id])}
          />
        );
      })}
    </div>
  );
}

'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { COLORES_NOTA, ETIQUETA_COLOR, type ColorNota, type ItemNota } from './tipos';
import styles from './notas.module.css';

/** Clases de color de una nota (o ninguna). */
export function claseColor(color: ColorNota | null): string | undefined {
  return color ? clsx(styles[`color_${color}`], styles.coloreada) : undefined;
}

/** Puntos de colores para elegir (o quitar) el color. */
export function Paleta({ valor, onChange }: { valor: ColorNota | null; onChange: (color: ColorNota | null) => void }) {
  return (
    <div className={styles.paleta} role="group" aria-label="Color">
      <button
        type="button"
        className={clsx(styles.punto, valor === null && styles.puntoActivo)}
        title="Sin color"
        aria-label="Sin color"
        aria-pressed={valor === null}
        onClick={() => onChange(null)}
      />
      {COLORES_NOTA.map((c) => (
        <button
          key={c}
          type="button"
          className={clsx(styles.punto, claseColor(c), valor === c && styles.puntoActivo)}
          title={ETIQUETA_COLOR[c]}
          aria-label={ETIQUETA_COLOR[c]}
          aria-pressed={valor === c}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}

/**
 * Lista editable con casillas: tildar, reescribir, quitar y agregar ítems
 * (Enter en el último agrega uno nuevo).
 */
export function EditorLista({ items, onChange }: { items: ItemNota[]; onChange: (items: ItemNota[]) => void }) {
  const [nuevo, setNuevo] = useState('');
  const cambiar = (i: number, cambio: Partial<ItemNota>) => onChange(items.map((item, j) => (j === i ? { ...item, ...cambio } : item)));
  const agregar = () => {
    if (!nuevo.trim()) return;
    onChange([...items, { texto: nuevo.trim(), hecho: false }]);
    setNuevo('');
  };
  return (
    <ul className={styles.lista}>
      {items.map((item, i) => (
        <li key={i} className={styles.item}>
          <input type="checkbox" checked={item.hecho} onChange={(e) => cambiar(i, { hecho: e.target.checked })} aria-label={`Tildar ${item.texto}`} />
          <input
            type="text"
            value={item.texto}
            className={item.hecho ? styles.hecho : undefined}
            onChange={(e) => cambiar(i, { texto: e.target.value })}
            maxLength={500}
          />
          <button type="button" className={styles.quitarItem} aria-label={`Quitar ${item.texto}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>
            ×
          </button>
        </li>
      ))}
      <li className={styles.item}>
        <input type="checkbox" disabled aria-hidden />
        <input
          type="text"
          value={nuevo}
          placeholder="Agregar ítem"
          maxLength={500}
          onChange={(e) => setNuevo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              agregar();
            }
          }}
          onBlur={agregar}
        />
      </li>
    </ul>
  );
}

/** Texto ↔ lista: cada línea pasa a ser un ítem, y al revés. */
export function textoALista(texto: string): ItemNota[] {
  return texto
    .split('\n')
    .map((l) => l.replace(/^\s*[-*•☐☑]\s*/, '').trim())
    .filter(Boolean)
    .map((t) => ({ texto: t, hecho: false }));
}
export function listaATexto(items: ItemNota[]): string {
  return items.map((i) => i.texto).join('\n');
}

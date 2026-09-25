'use client';

import clsx from 'clsx';
import type { Tarea } from '@/shared/lib/api/types';
import styles from './agenda.module.css';

/**
 * Tareas con vencimiento dentro del calendario de la Agenda (2026-09-24,
 * decisión del usuario). Se dibujan como chip de "todo el día" con casilla
 * — distintas de los eventos, que tienen hora — y las completadas quedan
 * atenuadas con ✓, igual que un evento realizado. Las canceladas no llegan acá.
 */
export function TareaChip({
  tarea,
  vencida,
  onClick,
}: {
  tarea: Tarea;
  vencida: boolean;
  onClick: (tarea: Tarea) => void;
}) {
  return (
    <button
      type="button"
      className={clsx(
        styles.chip,
        styles.chipTarea,
        tarea.estado === 'COMPLETADA' && styles.tareaCompletada,
        vencida && styles.tareaVencida,
      )}
      title={`Tarea · ${tarea.titulo} · ${tarea.asignadoA.nombreCompleto}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick(tarea);
      }}
    >
      <span className={styles.chipTitulo}>{tarea.titulo}</span>
    </button>
  );
}

/** Agrupa por día de vencimiento (`@db.Date`, llega como medianoche UTC — se toma la fecha tal cual, sin huso). */
export function tareasPorDia(tareas: Tarea[]): Map<string, Tarea[]> {
  const porDia = new Map<string, Tarea[]>();
  for (const tarea of tareas) {
    if (!tarea.fechaVencimiento) continue;
    const dia = tarea.fechaVencimiento.slice(0, 10);
    if (!porDia.has(dia)) porDia.set(dia, []);
    porDia.get(dia)!.push(tarea);
  }
  return porDia;
}

export function estaVencida(tarea: Tarea, hoy: string): boolean {
  return (
    (tarea.estado === 'PENDIENTE' || tarea.estado === 'EN_PROGRESO') &&
    !!tarea.fechaVencimiento &&
    tarea.fechaVencimiento.slice(0, 10) < hoy
  );
}

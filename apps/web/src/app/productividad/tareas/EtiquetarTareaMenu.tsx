'use client';

import { useState } from 'react';
import { apiPut } from '@/shared/lib/api/client';
import type { EtiquetaTarea, Tarea } from '@/shared/lib/api/types';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  IconButton,
} from '@/shared/ui';
import { TagIcon } from '@/shared/lib/icons';
import styles from '../productividad.module.css';

/**
 * Poner o sacar etiquetas de una Tarea desde el listado (2026-10-07): el
 * asignado en las suyas, el administrador en cualquiera. Cada clic guarda
 * al instante y el menú queda abierto para marcar varias.
 */
export function EtiquetarTareaMenu({
  tarea,
  etiquetas,
  onCambio,
  onError,
}: {
  tarea: Tarea;
  etiquetas: EtiquetaTarea[];
  onCambio: () => void;
  onError: (mensaje: string) => void;
}) {
  const [seleccion, setSeleccion] = useState(() => tarea.etiquetas.map((e) => e.etiqueta.id));
  const [guardando, setGuardando] = useState(false);

  async function alternar(id: string) {
    const nueva = seleccion.includes(id) ? seleccion.filter((x) => x !== id) : [...seleccion, id];
    setSeleccion(nueva);
    setGuardando(true);
    try {
      await apiPut<Tarea>(`/tareas/${tarea.id}/etiquetas`, { etiquetaIds: nueva });
      onCambio();
    } catch (err) {
      setSeleccion(seleccion);
      onError(err instanceof Error ? err.message : 'No se pudieron guardar las etiquetas.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <DropdownMenu
      onOpenChange={(abierto) => abierto && setSeleccion(tarea.etiquetas.map((e) => e.etiqueta.id))}
    >
      <DropdownMenuTrigger asChild>
        <IconButton size="sm" label="Etiquetas">
          <TagIcon />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>{guardando ? 'Guardando…' : 'Etiquetas de la Tarea'}</DropdownMenuLabel>
        {etiquetas.length === 0 && (
          <DropdownMenuItem disabled>Todavía no hay etiquetas</DropdownMenuItem>
        )}
        {etiquetas.map((e) => {
          const marcada = seleccion.includes(e.id);
          return (
            <DropdownMenuItem
              key={e.id}
              onSelect={(evento) => {
                evento.preventDefault();
                void alternar(e.id);
              }}
              aria-checked={marcada}
              role="menuitemcheckbox"
            >
              <span
                className={styles.etiquetaPunto}
                style={{ '--etiqueta': e.color } as React.CSSProperties}
                aria-hidden
              />
              <span style={{ flex: 1 }}>{e.nombre}</span>
              <span aria-hidden>{marcada ? '✓' : ''}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

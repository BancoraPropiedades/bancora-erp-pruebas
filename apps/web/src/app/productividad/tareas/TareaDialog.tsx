'use client';

import { useEffect, useState } from 'react';
import { apiPatch, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import type { EtiquetaTarea, PrioridadTarea, Tarea } from '@/shared/lib/api/types';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
  IconButton,
} from '@/shared/ui';
import { PencilIcon, PlusIcon } from '@/shared/lib/icons';
import { SelectorEtiquetas } from './etiquetas';
import styles from '../productividad.module.css';

const ETIQUETA_PRIORIDAD: Record<PrioridadTarea, string> = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
};

/**
 * Alta y edición de Tarea (2026-09-22, pedido directo del cliente) — to-do
 * interno asignable a un agente del equipo. Sin `tarea` es el alta ("Nueva
 * Tarea"); con `tarea` edita título, descripción, asignación, prioridad y
 * vencimiento (2026-09-24) — vaciar el vencimiento lo quita. Etiquetas del
 * catálogo compartido desde 2026-10-07.
 */
export function TareaDialog({
  tarea,
  etiquetas,
  onGuardada,
}: {
  tarea?: Tarea;
  etiquetas: EtiquetaTarea[];
  onGuardada?: () => void;
}) {
  const { usuarios } = useUsuarios();
  const { usuario } = useSession();
  const editando = Boolean(tarea);
  const [abierto, setAbierto] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [prioridad, setPrioridad] = useState<PrioridadTarea>('MEDIA');
  const [asignadoAId, setAsignadoAId] = useState('');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [etiquetaIds, setEtiquetaIds] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al abrir: en edición se cargan los valores actuales; en alta, por
  // defecto la Tarea queda asignada a quien la crea.
  useEffect(() => {
    if (!abierto) return;
    setError(null);
    if (tarea) {
      setTitulo(tarea.titulo);
      setDescripcion(tarea.descripcion ?? '');
      setPrioridad(tarea.prioridad);
      setAsignadoAId(tarea.asignadoAId);
      setFechaVencimiento(tarea.fechaVencimiento?.slice(0, 10) ?? '');
      setEtiquetaIds(tarea.etiquetas.map((e) => e.etiqueta.id));
    } else if (usuario && asignadoAId === '') {
      setAsignadoAId(usuario.id);
    }
  }, [abierto, tarea, usuario, asignadoAId]);

  const valido = titulo.trim() !== '' && asignadoAId !== '';

  async function guardar() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      if (tarea) {
        await apiPatch<Tarea>(`/tareas/${tarea.id}`, {
          titulo,
          descripcion: descripcion || null,
          prioridad,
          asignadoAId,
          fechaVencimiento: fechaVencimiento || null,
          etiquetaIds,
        });
      } else {
        await apiPost<Tarea>('/tareas', {
          titulo,
          descripcion: descripcion || undefined,
          prioridad,
          asignadoAId,
          fechaVencimiento: fechaVencimiento || undefined,
          etiquetaIds,
        });
        setTitulo('');
        setDescripcion('');
        setFechaVencimiento('');
        setEtiquetaIds([]);
      }
      setAbierto(false);
      onGuardada?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la Tarea.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        {editando ? (
          <IconButton size="sm" label="Editar tarea">
            <PencilIcon />
          </IconButton>
        ) : (
          <Button variant="primary">
            <PlusIcon />
            Nueva Tarea
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title={editando ? 'Editar Tarea' : 'Nueva Tarea'}>
        <DialogBody>
          <div className={styles.form}>
            <label>
              Título
              <input
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej. Llamar para coordinar visita"
              />
            </label>
            <label>
              Descripción (opcional)
              <textarea
                rows={2}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </label>
            <div className={styles.formGrid}>
              <label>
                Asignada a
                <select value={asignadoAId} onChange={(e) => setAsignadoAId(e.target.value)}>
                  <option value="">Elegir…</option>
                  {usuarios.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombreCompleto}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Prioridad
                <select
                  value={prioridad}
                  onChange={(e) => setPrioridad(e.target.value as PrioridadTarea)}
                >
                  {(Object.keys(ETIQUETA_PRIORIDAD) as PrioridadTarea[]).map((p) => (
                    <option key={p} value={p}>
                      {ETIQUETA_PRIORIDAD[p]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Vencimiento (opcional)
              <input
                type="date"
                value={fechaVencimiento}
                onChange={(e) => setFechaVencimiento(e.target.value)}
              />
            </label>
            <div className={styles.form} style={{ gap: '0.35rem' }}>
              <span>Etiquetas (opcional)</span>
              <SelectorEtiquetas etiquetas={etiquetas} seleccion={etiquetaIds} onChange={setEtiquetaIds} />
            </div>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={guardar}>
            {enviando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear Tarea'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

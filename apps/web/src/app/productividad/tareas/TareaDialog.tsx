'use client';

import { useEffect, useState } from 'react';
import { apiPatch, apiPost } from '@/shared/lib/api/client';
import { useAperturaRemota, type TipoNuevo } from '@/features/nuevo/nuevo';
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
import { BellIcon, PencilIcon, PlusIcon } from '@/shared/lib/icons';
import { SelectorEtiquetas } from './etiquetas';
import { aDatetimeLocal } from './tarea-utils';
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
 * catálogo compartido desde 2026-10-07. Desde 2026-11-12 cualquier usuario
 * crea Tareas para sí (asignarlas a otro sigue siendo del administrador), y
 * hay "Recordarme" con fecha y hora; `modo="recordatorio"` es el alta corta
 * (qué y cuándo) para anotar un recordatorio rápido.
 */
export function TareaDialog({
  tarea,
  etiquetas,
  onGuardada,
  modo = 'tarea',
  aperturaRemota,
}: {
  /** Se abre solo desde "+ Nuevo". */
  aperturaRemota?: TipoNuevo;
  tarea?: Tarea;
  etiquetas: EtiquetaTarea[];
  onGuardada?: () => void;
  modo?: 'tarea' | 'recordatorio';
}) {
  const { usuarios } = useUsuarios();
  const { usuario, roles } = useSession();
  const esAdmin = roles.includes('administrador');
  const editando = Boolean(tarea);
  const esRecordatorio = modo === 'recordatorio' && !editando;
  const [abierto, setAbierto] = useState(false);
  useAperturaRemota(aperturaRemota, () => setAbierto(true));
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [prioridad, setPrioridad] = useState<PrioridadTarea>('MEDIA');
  const [asignadoAId, setAsignadoAId] = useState('');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [recordatorio, setRecordatorio] = useState('');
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
      setRecordatorio(aDatetimeLocal(tarea.recordatorioAt));
      setEtiquetaIds(tarea.etiquetas.map((e) => e.etiqueta.id));
    } else if (usuario && (asignadoAId === '' || !esAdmin)) {
      setAsignadoAId(usuario.id);
    }
  }, [abierto, tarea, usuario, asignadoAId, esAdmin]);

  // Quien no es administrador solo se asigna Tareas a sí mismo.
  const opcionesAsignado = esAdmin ? usuarios : usuarios.filter((u) => u.id === usuario?.id);
  const valido = titulo.trim() !== '' && asignadoAId !== '' && (!esRecordatorio || recordatorio !== '');
  // El navegador da la hora local (Argentina); la API la guarda con zona.
  const recordatorioIso = recordatorio ? new Date(recordatorio).toISOString() : null;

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
          recordatorioAt: recordatorioIso,
          etiquetaIds,
        });
      } else {
        await apiPost<Tarea>('/tareas', {
          titulo,
          descripcion: descripcion || undefined,
          prioridad,
          asignadoAId,
          fechaVencimiento: fechaVencimiento || undefined,
          recordatorioAt: recordatorioIso ?? undefined,
          etiquetaIds,
        });
        setTitulo('');
        setDescripcion('');
        setFechaVencimiento('');
        setRecordatorio('');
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
        ) : esRecordatorio ? (
          <Button variant="secondary">
            <BellIcon />
            Recordatorio
          </Button>
        ) : (
          <Button variant="primary">
            <PlusIcon />
            Nueva Tarea
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title={editando ? 'Editar Tarea' : esRecordatorio ? 'Nuevo recordatorio' : 'Nueva Tarea'}>
        <DialogBody>
          <div className={styles.form}>
            <label>
              {esRecordatorio ? 'Qué tenés que recordar' : 'Título'}
              <input
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder={esRecordatorio ? 'Ej. Llamar a Lucía por la visita' : 'Ej. Llamar para coordinar visita'}
              />
            </label>
            {esRecordatorio && (
              <label>
                Cuándo
                <input type="datetime-local" value={recordatorio} onChange={(e) => setRecordatorio(e.target.value)} />
                <span className={styles.ayudaCampo}>Te avisa en el celular a esa hora (con Google Calendar conectado).</span>
              </label>
            )}
            <label>
              {esRecordatorio ? 'Nota (opcional)' : 'Descripción (opcional)'}
              <textarea
                rows={2}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </label>
            {!esRecordatorio && (
            <>
            <div className={styles.formGrid}>
              <label>
                Asignada a
                <select value={asignadoAId} onChange={(e) => setAsignadoAId(e.target.value)} disabled={!esAdmin}>
                  <option value="">Elegir…</option>
                  {opcionesAsignado.map((u) => (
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
            <div className={styles.formGrid}>
              <label>
                Vencimiento (opcional)
                <input
                  type="date"
                  value={fechaVencimiento}
                  onChange={(e) => setFechaVencimiento(e.target.value)}
                />
              </label>
              <label>
                Recordarme (opcional)
                <input type="datetime-local" value={recordatorio} onChange={(e) => setRecordatorio(e.target.value)} />
              </label>
            </div>
            <div className={styles.form} style={{ gap: '0.35rem' }}>
              <span>Etiquetas (opcional)</span>
              <SelectorEtiquetas etiquetas={etiquetas} seleccion={etiquetaIds} onChange={setEtiquetaIds} />
            </div>
            </>
            )}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={guardar}>
            {enviando ? 'Guardando…' : editando ? 'Guardar cambios' : esRecordatorio ? 'Crear recordatorio' : 'Crear Tarea'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

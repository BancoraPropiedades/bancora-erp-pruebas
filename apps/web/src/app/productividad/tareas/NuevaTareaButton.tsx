'use client';

import { useState } from 'react';
import { apiPost } from '@/shared/lib/api/client';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import type { PrioridadTarea, Tarea } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../productividad.module.css';

const ETIQUETA_PRIORIDAD: Record<PrioridadTarea, string> = { BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta' };

/** Alta de Tarea (2026-09-22, pedido directo del cliente) — to-do interno asignable a un agente del equipo. */
export function NuevaTareaButton({ onCreada }: { onCreada?: () => void }) {
  const { usuarios } = useUsuarios();
  const [abierto, setAbierto] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [prioridad, setPrioridad] = useState<PrioridadTarea>('MEDIA');
  const [asignadoAId, setAsignadoAId] = useState('');
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valido = titulo.trim() !== '' && asignadoAId !== '';

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<Tarea>('/tareas', {
        titulo,
        descripcion: descripcion || undefined,
        prioridad,
        asignadoAId,
        fechaVencimiento: fechaVencimiento || undefined,
      });
      setAbierto(false);
      setTitulo('');
      setDescripcion('');
      setFechaVencimiento('');
      onCreada?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la Tarea.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nueva Tarea</Button>
      </DialogTrigger>
      <DialogContent title="Nueva Tarea">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Título
              <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej. Llamar para coordinar visita" />
            </label>
            <label>
              Descripción (opcional)
              <textarea rows={2} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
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
                <select value={prioridad} onChange={(e) => setPrioridad(e.target.value as PrioridadTarea)}>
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
              <input type="date" value={fechaVencimiento} onChange={(e) => setFechaVencimiento(e.target.value)} />
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear Tarea'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

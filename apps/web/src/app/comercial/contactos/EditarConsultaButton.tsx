'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import type { Consulta } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './contacto-detail.module.css';

/** Edita el detalle en texto libre de una Consulta ya creada — la única forma de cargarlo después del alta (docs de este módulo: `observaciones` existía en el modelo pero no tenía UI de edición). */
export function EditarConsultaButton({ consulta }: { consulta: Consulta }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [observaciones, setObservaciones] = useState(consulta.observaciones ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/consultas/${consulta.id}`, { observaciones: observaciones || undefined });
      setAbierto(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Editar</Button>
      </DialogTrigger>
      <DialogContent title="Editar Consulta">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Detalle (qué contó, qué busca exactamente, contexto útil para recordarlo después)
              <textarea rows={4} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={enviando} onClick={guardar}>
            {enviando ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

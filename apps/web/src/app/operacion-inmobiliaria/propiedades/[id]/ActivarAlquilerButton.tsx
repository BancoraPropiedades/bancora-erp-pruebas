'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Alquiler, CatalogoValor } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/**
 * Activación de Alquiler (docs/02_DATABASE_DESIGN.md §6). Un único evento:
 * crear el registro de Alquiler junto con su primera condición económica
 * — sin estado "programado" intermedio (decisión cerrada). El backend
 * revalida las cinco condiciones de activación de forma independiente del
 * formulario (nunca confía en que el cliente ya las cumplió).
 */
export function ActivarAlquilerButton({ contratoId }: { contratoId: string }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [abierto, setAbierto] = useState(false);
  const [monedas, setMonedas] = useState<CatalogoValor[]>([]);
  const [indices, setIndices] = useState<CatalogoValor[]>([]);
  const [monto, setMonto] = useState('');
  const [monedaCodigo, setMonedaCodigo] = useState('ARS');
  const [indiceActualizacionCodigo, setIndiceActualizacionCodigo] = useState('icl');
  const [diaVencimiento, setDiaVencimiento] = useState('10');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/moneda').then(setMonedas).catch(() => setMonedas([]));
    apiGet<CatalogoValor[]>('/catalogos/indice_actualizacion').then(setIndices).catch(() => setIndices([]));
  }, [abierto]);

  async function activar() {
    if (!actorId || !monto || !monedaCodigo || !diaVencimiento) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<Alquiler>(
        `/contratos/${contratoId}/alquiler`,
        {
          monto: Number(monto),
          monedaCodigo,
          indiceActualizacionCodigo: indiceActualizacionCodigo || undefined,
          diaVencimiento: Number(diaVencimiento),
        },
        actorId,
      );
      setAbierto(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo activar el Alquiler.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Activar Alquiler</Button>
      </DialogTrigger>
      <DialogContent title="Activar Alquiler — condición económica inicial" size="sm">
        <DialogBody>
          <div className={styles.form}>
            <div className={styles.formGrid}>
              <label>
                Monto
                <input type="number" min="0.01" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} />
              </label>
              <label>
                Moneda
                <select value={monedaCodigo} onChange={(e) => setMonedaCodigo(e.target.value)}>
                  {monedas.map((m) => (
                    <option key={m.id} value={m.codigo}>
                      {m.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className={styles.formGrid}>
              <label>
                Índice de actualización
                <select value={indiceActualizacionCodigo} onChange={(e) => setIndiceActualizacionCodigo(e.target.value)}>
                  {indices.map((i) => (
                    <option key={i.id} value={i.codigo}>
                      {i.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Día de vencimiento
                <input type="number" min="1" max="31" value={diaVencimiento} onChange={(e) => setDiaVencimiento(e.target.value)} />
              </label>
            </div>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!monto || enviando} onClick={activar}>
            {enviando ? 'Activando…' : 'Activar Alquiler'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

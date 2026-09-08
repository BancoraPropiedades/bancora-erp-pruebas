'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiPost } from '@/shared/lib/api/client';
import type { Cartera, MovimientoFinanciero } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../financiero.module.css';

const HOY = () => new Date().toISOString().slice(0, 10);

/** Alta de una transferencia desde `cartera` hacia otra Cartera activa — una única operación atómica (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección E/L). */
export function RegistrarTransferenciaButton({ cartera, otrasCarteras }: { cartera: Cartera; otrasCarteras: Cartera[] }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [abierto, setAbierto] = useState(false);
  const [carteraDestinoId, setCarteraDestinoId] = useState('');
  const [importe, setImporte] = useState('');
  const [fecha, setFecha] = useState(HOY());
  const [concepto, setConcepto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const importeNumerico = Number(importe);
  const valido = carteraDestinoId && importe.trim() !== '' && importeNumerico > 0 && fecha;

  async function registrar() {
    if (!actorId || !valido) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<MovimientoFinanciero>(
        '/financiero/movimientos/transferencias',
        {
          carteraOrigenId: cartera.id,
          carteraDestinoId,
          importe: importeNumerico,
          monedaCodigo: cartera.moneda.codigo,
          fecha,
          concepto: concepto.trim() || undefined,
        },
        actorId,
      );
      setAbierto(false);
      setImporte('');
      setConcepto('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la transferencia.');
    } finally {
      setEnviando(false);
    }
  }

  if (otrasCarteras.length === 0) return null;

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="secondary">Transferir a otra Cartera</Button>
      </DialogTrigger>
      <DialogContent title="Registrar transferencia">
        <DialogBody>
          <div className={styles.form}>
            <p className={styles.subtitle}>
              Desde <strong>{cartera.nombre}</strong>
            </p>
            <label>
              Hacia
              <select value={carteraDestinoId} onChange={(e) => setCarteraDestinoId(e.target.value)}>
                <option value="">Elegir Cartera de destino…</option>
                {otrasCarteras.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.formGrid}>
              <label>
                Importe ({cartera.moneda.codigo})
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={importe}
                  onChange={(e) => setImporte(e.target.value)}
                  placeholder="0.00"
                />
              </label>
              <label>
                Fecha
                <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
            </div>
            <label>
              Concepto (opcional)
              <input value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej. Depósito de caja a cuenta" />
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={registrar}>
            {enviando ? 'Transfiriendo…' : 'Transferir'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

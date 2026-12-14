'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Cartera, CatalogoValor, Recibo } from '@/shared/lib/api/types';
import { formatMontoExacto, hoyISOArgentina } from '@/shared/lib/format';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter } from '@/shared/ui';
import styles from '../financiero.module.css';

/** Registrar que el recibo se pagó: a qué caja entra, cuándo y cómo. */
export function CobrarReciboDialog({
  recibo,
  onCerrar,
  onCobrado,
}: {
  recibo: Recibo;
  onCerrar: () => void;
  onCobrado: (r: Recibo) => void;
}) {
  const moneda = recibo.moneda.codigo;
  const [carteras, setCarteras] = useState<Cartera[] | null>(null);
  const [metodos, setMetodos] = useState<CatalogoValor[]>([]);
  const [carteraId, setCarteraId] = useState(recibo.cartera?.id ?? '');
  const [metodo, setMetodo] = useState(recibo.metodoPago?.codigo ?? '');
  const [fecha, setFecha] = useState(hoyISOArgentina());
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<Cartera[]>('/financiero/carteras')
      .then((todas) => {
        const sirven = todas.filter(
          (c) => c.estado === 'ACTIVA' && c.ambito === 'EMPRESARIAL' && c.moneda.codigo === moneda,
        );
        setCarteras(sirven);
        if (sirven.length === 1) setCarteraId(sirven[0]!.id);
      })
      .catch(() => setCarteras([]));
    apiGet<CatalogoValor[]>('/catalogos/metodo_pago')
      .then(setMetodos)
      .catch(() => setMetodos([]));
  }, [moneda]);

  async function cobrar() {
    setEnviando(true);
    setError(null);
    try {
      onCobrado(
        await apiPost<Recibo>(`/financiero/recibos/${recibo.id}/cobrar`, {
          fechaCobro: fecha,
          carteraId,
          metodoPagoCodigo: metodo,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el cobro.');
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent title="Registrar cobro del recibo">
        <DialogBody>
          <div className={styles.form}>
            <p className={styles.ayuda}>
              Entran <b>{formatMontoExacto(recibo.total, moneda)}</b> de {recibo.pagadorNombre}.
            </p>
            <label>
              Entra a la caja
              <select value={carteraId} onChange={(e) => setCarteraId(e.target.value)}>
                <option value="">Elegir…</option>
                {carteras?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            {carteras?.length === 0 && (
              <p className={styles.error}>No hay carteras activas en {moneda}: creá una en Carteras.</p>
            )}
            <div className={styles.formGrid}>
              <label>
                Cómo pagó
                <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                  <option value="">Elegir…</option>
                  {metodos.map((x) => (
                    <option key={x.id} value={x.codigo}>
                      {x.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Fecha del pago
                <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
            </div>
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!carteraId || !metodo || !fecha || enviando} onClick={() => void cobrar()}>
            {enviando ? 'Registrando…' : 'Registrar cobro'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Cartera, LiquidacionDetalle } from '@/shared/lib/api/types';
import { formatMonto } from '@/shared/lib/format';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../../financiero.module.css';

/** Fecha de hoy en la hora local (con toISOString, después de las 21 h ya sería mañana en UTC). */
const HOY = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Pago al propietario de una Liquidación cerrada (2026-10-11): registra el
 * egreso del neto desde una Cartera de Bancora (empresarial) en la misma
 * moneda. Con neto cero o
 * negativo no sale plata: solo queda marcada como saldada.
 */
export function PagarLiquidacion({ liq, onPagada }: { liq: LiquidacionDetalle; onPagada: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [carteras, setCarteras] = useState<Cartera[] | null>(null);
  const [carteraOrigenId, setCarteraOrigenId] = useState('');
  const [fecha, setFecha] = useState(HOY());
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const m = liq.moneda.codigo;
  const neto = Number(liq.totalNeto);
  const hayQuePagar = neto > 0;

  useEffect(() => {
    if (!abierto || !hayQuePagar) return;
    apiGet<Cartera[]>('/financiero/carteras')
      .then((data) => setCarteras(data.filter((c) => c.estado === 'ACTIVA' && c.ambito === 'EMPRESARIAL' && c.moneda.codigo === m)))
      .catch(() => setCarteras([]));
  }, [abierto, hayQuePagar, m]);

  const cartera = carteras?.find((c) => c.id === carteraOrigenId);
  const sinSaldo = cartera ? Number(cartera.saldo) < neto : false;
  const valido = Boolean(fecha) && (!hayQuePagar || (carteraOrigenId && !sinSaldo));

  async function pagar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPost(`/financiero/liquidaciones/${liq.id}/pagar`, {
        fecha,
        carteraOrigenId: hayQuePagar ? carteraOrigenId : undefined,
      });
      setAbierto(false);
      onPagada();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el pago.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(v) => {
        setAbierto(v);
        if (v) {
          setError(null);
          setFecha(HOY());
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="primary">{hayQuePagar ? 'Registrar pago' : 'Marcar como saldada'}</Button>
      </DialogTrigger>
      <DialogContent title={hayQuePagar ? 'Pagar al propietario' : 'Marcar como saldada'} size="sm">
        <DialogBody>
          <div className={styles.form}>
            {hayQuePagar ? (
              <p>
                Se registra un egreso de <strong>{formatMonto(liq.totalNeto, m)}</strong> a {liq.contacto.nombreCompleto} en
                Tesorería, y la liquidación queda pagada.
              </p>
            ) : (
              <p>
                El neto es <strong>{formatMonto(liq.totalNeto, m)}</strong>: no hay nada que pagarle.
                {neto < 0 ? ' Lo que el propietario debe se cobra aparte, como una cobranza o un ingreso en Tesorería.' : ''}{' '}
                La liquidación queda saldada sin movimiento de caja.
              </p>
            )}
            {hayQuePagar && (
              <label>
                Fecha del pago
                <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
            )}
            {hayQuePagar && (
              <label>
                Cartera de la que sale ({m})
                <select value={carteraOrigenId} onChange={(e) => setCarteraOrigenId(e.target.value)} disabled={carteras === null}>
                  <option value="">{carteras === null ? 'Cargando…' : carteras.length ? 'Elegir…' : `No hay carteras de Bancora activas en ${m}`}</option>
                  {carteras?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} — saldo {formatMonto(c.saldo, m)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {sinSaldo && <p className={styles.error}>Esa cartera no tiene saldo suficiente para el pago.</p>}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={pagar}>
            {enviando ? 'Registrando…' : hayQuePagar ? 'Registrar pago' : 'Marcar como saldada'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

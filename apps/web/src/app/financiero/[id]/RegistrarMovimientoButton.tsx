'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Cartera, CatalogoValor, MovimientoFinanciero } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../financiero.module.css';

const HOY = () => new Date().toISOString().slice(0, 10);

/** Alta de un ingreso o de un egreso sobre `cartera` — docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección L. */
export function RegistrarMovimientoButton({ cartera, tipo }: { cartera: Cartera; tipo: 'INGRESO' | 'EGRESO' }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [abierto, setAbierto] = useState(false);
  const [categorias, setCategorias] = useState<CatalogoValor[]>([]);
  const [importe, setImporte] = useState('');
  const [monedaCodigo, setMonedaCodigo] = useState(cartera.moneda.codigo);
  const [fecha, setFecha] = useState(HOY());
  const [categoriaCodigo, setCategoriaCodigo] = useState('');
  const [concepto, setConcepto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/categoria_movimiento_financiero').then(setCategorias).catch(() => setCategorias([]));
  }, [abierto]);

  const importeNumerico = Number(importe);
  const valido = importe.trim() !== '' && importeNumerico > 0 && monedaCodigo && fecha;

  async function registrar() {
    if (!actorId || !valido) return;
    setEnviando(true);
    setError(null);
    try {
      const ruta = tipo === 'INGRESO' ? '/financiero/movimientos/ingresos' : '/financiero/movimientos/egresos';
      const carteraKey = tipo === 'INGRESO' ? 'carteraDestinoId' : 'carteraOrigenId';
      await apiPost<MovimientoFinanciero>(
        ruta,
        {
          [carteraKey]: cartera.id,
          importe: importeNumerico,
          monedaCodigo,
          fecha,
          categoriaCodigo: categoriaCodigo || undefined,
          concepto: concepto.trim() || undefined,
        },
        actorId,
      );
      setAbierto(false);
      setImporte('');
      setConcepto('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : `No se pudo registrar el ${tipo === 'INGRESO' ? 'ingreso' : 'egreso'}.`);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant={tipo === 'INGRESO' ? 'primary' : 'secondary'}>
          {tipo === 'INGRESO' ? 'Registrar ingreso' : 'Registrar egreso'}
        </Button>
      </DialogTrigger>
      <DialogContent title={tipo === 'INGRESO' ? 'Registrar ingreso' : 'Registrar egreso'}>
        <DialogBody>
          <div className={styles.form}>
            <p className={styles.subtitle}>
              {tipo === 'INGRESO' ? 'Hacia' : 'Desde'} <strong>{cartera.nombre}</strong>
            </p>
            <div className={styles.formGrid}>
              <label>
                Importe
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
                Moneda
                <select value={monedaCodigo} onChange={(e) => setMonedaCodigo(e.target.value)}>
                  <option value="ARS">Pesos argentinos</option>
                  <option value="USD">Dólares</option>
                </select>
              </label>
            </div>
            <div className={styles.formGrid}>
              <label>
                Fecha
                <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
              <label>
                Categoría (opcional)
                <select value={categoriaCodigo} onChange={(e) => setCategoriaCodigo(e.target.value)}>
                  <option value="">Sin categoría</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.codigo}>
                      {c.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Concepto (opcional)
              <input value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Ej. Cobro alquiler septiembre" />
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={registrar}>
            {enviando ? 'Registrando…' : 'Registrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

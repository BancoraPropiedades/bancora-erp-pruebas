'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Cartera, CatalogoValor, Contrato, Gasto, PagadorGasto, Propiedad } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../financiero.module.css';

const HOY = () => new Date().toISOString().slice(0, 10);

const ETIQUETA_PAGADOR: Record<PagadorGasto, string> = {
  BANCORA: 'Bancora (gasto operativo propio)',
  INQUILINO: 'Inquilino',
  PROPIETARIO: 'Propietario',
};

/** Alta de Gasto (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md). `carteraOrigenId` solo es obligatoria si `pagador=BANCORA` (el gasto realmente sale de una Cartera de Bancora) — validado también en el backend. */
export function NuevoGastoButton({ onCreado }: { onCreado?: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [propiedades, setPropiedades] = useState<Propiedad[]>([]);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [categorias, setCategorias] = useState<CatalogoValor[]>([]);
  const [carteras, setCarteras] = useState<Cartera[]>([]);

  const [propiedadId, setPropiedadId] = useState('');
  const [contratoId, setContratoId] = useState('');
  const [fecha, setFecha] = useState(HOY());
  const [categoriaCodigo, setCategoriaCodigo] = useState('');
  const [importe, setImporte] = useState('');
  const [monedaCodigo, setMonedaCodigo] = useState('ARS');
  const [porcentajePropietario, setPorcentajePropietario] = useState<'0' | '100'>('100');
  const [pagador, setPagador] = useState<PagadorGasto>('PROPIETARIO');
  const [carteraOrigenId, setCarteraOrigenId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<Propiedad[]>('/propiedades').then(setPropiedades).catch(() => setPropiedades([]));
    apiGet<CatalogoValor[]>('/catalogos/categoria_movimiento_financiero').then(setCategorias).catch(() => setCategorias([]));
    apiGet<Cartera[]>('/financiero/carteras').then((data) => setCarteras(data.filter((c) => c.estado === 'ACTIVA'))).catch(() => setCarteras([]));
  }, [abierto]);

  useEffect(() => {
    setContratoId('');
    if (!propiedadId) {
      setContratos([]);
      return;
    }
    apiGet<Contrato[]>(`/contratos?propiedadId=${propiedadId}`).then(setContratos).catch(() => setContratos([]));
  }, [propiedadId]);

  const necesitaCartera = pagador === 'BANCORA';
  const valido = propiedadId && fecha && importe.trim() !== '' && Number(importe) > 0 && (!necesitaCartera || carteraOrigenId);

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<Gasto>('/financiero/gastos', {
        propiedadId,
        contratoId: contratoId || undefined,
        fecha,
        categoriaCodigo: categoriaCodigo || undefined,
        importe: Number(importe),
        monedaCodigo,
        porcentajeResponsablePropietario: Number(porcentajePropietario),
        pagador,
        carteraOrigenId: necesitaCartera ? carteraOrigenId : undefined,
      });
      setAbierto(false);
      setPropiedadId('');
      setImporte('');
      onCreado?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el Gasto.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nuevo Gasto</Button>
      </DialogTrigger>
      <DialogContent title="Nuevo Gasto">
        <DialogBody>
          <div className={styles.form}>
            <div className={styles.formGrid}>
              <label>
                Propiedad
                <select value={propiedadId} onChange={(e) => setPropiedadId(e.target.value)}>
                  <option value="">Elegir…</option>
                  {propiedades.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.direccionCalle} {p.direccionAltura}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Contrato (opcional)
                <select value={contratoId} onChange={(e) => setContratoId(e.target.value)} disabled={!propiedadId}>
                  <option value="">Sin Contrato asociado</option>
                  {contratos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.tipoContrato === 'LOCACION' ? 'Locación' : 'Venta'} — firmado {c.fechaFirma.slice(0, 10)}
                    </option>
                  ))}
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
            <div className={styles.formGrid}>
              <label>
                Importe
                <input type="number" min="0.01" step="0.01" value={importe} onChange={(e) => setImporte(e.target.value)} placeholder="0.00" />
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
                ¿Quién lo paga?
                <select value={pagador} onChange={(e) => setPagador(e.target.value as PagadorGasto)}>
                  {(Object.keys(ETIQUETA_PAGADOR) as PagadorGasto[]).map((p) => (
                    <option key={p} value={p}>
                      {ETIQUETA_PAGADOR[p]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Responsable del costo
                <select value={porcentajePropietario} onChange={(e) => setPorcentajePropietario(e.target.value as '0' | '100')}>
                  <option value="100">Propietario (100%)</option>
                  <option value="0">Bancora (0% al propietario)</option>
                </select>
              </label>
            </div>
            {necesitaCartera && (
              <label>
                Cartera de origen
                <select value={carteraOrigenId} onChange={(e) => setCarteraOrigenId(e.target.value)}>
                  <option value="">Elegir…</option>
                  {carteras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
            {enviando ? 'Registrando…' : 'Registrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

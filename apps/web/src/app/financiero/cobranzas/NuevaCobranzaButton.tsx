'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Cartera, CatalogoValor, Cobranza, Contrato, Propiedad } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../financiero.module.css';

const HOY = () => new Date().toISOString().slice(0, 10);

/**
 * Alta de Cobranza (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md). El
 * backend acepta `alquilerId` XOR `contratoId` — no existe un endpoint
 * para listar "todos los Alquileres/Contratos" (mismo hueco que tenía
 * Contactos: solo se puede listar Contratos de UNA Propiedad puntual,
 * `GET /contratos?propiedadId=`), así que el selector es en dos pasos:
 * Propiedad → Contrato de esa Propiedad. Se manda `contratoId` — más
 * simple que resolver además el Alquiler asociado.
 */
export function NuevaCobranzaButton({ onCreada }: { onCreada?: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [carteras, setCarteras] = useState<Cartera[]>([]);
  const [propiedades, setPropiedades] = useState<Propiedad[]>([]);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [conceptos, setConceptos] = useState<CatalogoValor[]>([]);
  const [metodosPago, setMetodosPago] = useState<CatalogoValor[]>([]);

  const [propiedadId, setPropiedadId] = useState('');
  const [contratoId, setContratoId] = useState('');
  const [carteraDestinoId, setCarteraDestinoId] = useState('');
  const [importe, setImporte] = useState('');
  const [monedaCodigo, setMonedaCodigo] = useState('ARS');
  const [fechaCobro, setFechaCobro] = useState(HOY());
  const [periodoDevengado, setPeriodoDevengado] = useState(HOY().slice(0, 7));
  const [conceptoCodigo, setConceptoCodigo] = useState('');
  const [metodoPagoCodigo, setMetodoPagoCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<Cartera[]>('/financiero/carteras').then((data) => setCarteras(data.filter((c) => c.estado === 'ACTIVA'))).catch(() => setCarteras([]));
    apiGet<Propiedad[]>('/propiedades').then(setPropiedades).catch(() => setPropiedades([]));
    apiGet<CatalogoValor[]>('/catalogos/concepto_cobranza').then(setConceptos).catch(() => setConceptos([]));
    apiGet<CatalogoValor[]>('/catalogos/metodo_pago').then(setMetodosPago).catch(() => setMetodosPago([]));
  }, [abierto]);

  useEffect(() => {
    setContratoId('');
    if (!propiedadId) {
      setContratos([]);
      return;
    }
    apiGet<Contrato[]>(`/contratos?propiedadId=${propiedadId}`).then(setContratos).catch(() => setContratos([]));
  }, [propiedadId]);

  const valido =
    contratoId && carteraDestinoId && importe.trim() !== '' && Number(importe) > 0 && fechaCobro && periodoDevengado && conceptoCodigo && metodoPagoCodigo;

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<Cobranza>('/financiero/cobranzas', {
        contratoId,
        carteraDestinoId,
        importe: Number(importe),
        monedaCodigo,
        fechaCobro,
        periodoDevengado: `${periodoDevengado}-01`,
        conceptoCodigo,
        metodoPagoCodigo,
      });
      setAbierto(false);
      setPropiedadId('');
      setImporte('');
      onCreada?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la Cobranza.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nueva Cobranza</Button>
      </DialogTrigger>
      <DialogContent title="Nueva Cobranza">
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
                Contrato
                <select value={contratoId} onChange={(e) => setContratoId(e.target.value)} disabled={!propiedadId}>
                  <option value="">{propiedadId ? 'Elegir…' : 'Elegí una Propiedad primero'}</option>
                  {contratos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.tipoContrato === 'LOCACION' ? 'Locación' : 'Venta'} — firmado {c.fechaFirma.slice(0, 10)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Cartera de destino
              <select value={carteraDestinoId} onChange={(e) => setCarteraDestinoId(e.target.value)}>
                <option value="">Elegir…</option>
                {carteras.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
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
                Fecha de cobro
                <input type="date" value={fechaCobro} onChange={(e) => setFechaCobro(e.target.value)} />
              </label>
              <label>
                Período devengado (mes)
                <input type="month" value={periodoDevengado} onChange={(e) => setPeriodoDevengado(e.target.value)} />
              </label>
            </div>
            <div className={styles.formGrid}>
              <label>
                Concepto
                <select value={conceptoCodigo} onChange={(e) => setConceptoCodigo(e.target.value)}>
                  <option value="">Elegir…</option>
                  {conceptos.map((c) => (
                    <option key={c.id} value={c.codigo}>
                      {c.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Método de pago
                <select value={metodoPagoCodigo} onChange={(e) => setMetodoPagoCodigo(e.target.value)}>
                  <option value="">Elegir…</option>
                  {metodosPago.map((m) => (
                    <option key={m.id} value={m.codigo}>
                      {m.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
            </div>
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

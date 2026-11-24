'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { CatalogoValor, Consulta } from '@/shared/lib/api/types';
import { TIPOS_OPERACION } from '@/shared/lib/consultas';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import styles from './contacto-detail.module.css';

const numero = (v: string) => (v.trim() === '' ? undefined : Number(v));

/**
 * Editar qué busca una Consulta (operación, presupuesto, zona, ambientes…),
 * su prioridad, de dónde vino y la próxima acción. Lo que contó se edita
 * aparte, en la ficha de la consulta (con historial).
 */
export function EditarConsultaButton({ consulta }: { consulta: Consulta }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [prioridades, setPrioridades] = useState<CatalogoValor[]>([]);
  const [origenes, setOrigenes] = useState<CatalogoValor[]>([]);
  const [operacion, setOperacion] = useState('');
  const [presupuesto, setPresupuesto] = useState('');
  const [moneda, setMoneda] = useState('USD');
  const [zona, setZona] = useState('');
  const [ambientes, setAmbientes] = useState('');
  const [dormitorios, setDormitorios] = useState('');
  const [banos, setBanos] = useState('');
  const [cochera, setCochera] = useState('');
  const [prioridad, setPrioridad] = useState('');
  const [origen, setOrigen] = useState('');
  const [proximaAccion, setProximaAccion] = useState('');
  const [proximaAccionFecha, setProximaAccionFecha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setOperacion(consulta.operacionBuscada?.codigo ?? '');
    setPresupuesto(consulta.presupuestoMonto ? String(Number(consulta.presupuestoMonto)) : '');
    setMoneda(consulta.presupuestoMoneda?.codigo ?? 'USD');
    setZona(consulta.ubicacionBuscada ?? '');
    setAmbientes(consulta.ambientes?.toString() ?? '');
    setDormitorios(consulta.dormitorios?.toString() ?? '');
    setBanos(consulta.banos?.toString() ?? '');
    setCochera(consulta.cochera === null ? '' : consulta.cochera ? 'si' : 'no');
    setPrioridad(consulta.prioridad?.codigo ?? '');
    setOrigen(consulta.origen?.codigo ?? '');
    setProximaAccion(consulta.proximaAccion ?? '');
    setProximaAccionFecha(consulta.proximaAccionFecha?.slice(0, 10) ?? '');
    setError(null);
    apiGet<CatalogoValor[]>('/catalogos/prioridad_lead')
      .then(setPrioridades)
      .catch(() => setPrioridades([]));
    apiGet<CatalogoValor[]>('/catalogos/origen_lead')
      .then(setOrigenes)
      .catch(() => setOrigenes([]));
  }, [abierto, consulta]);

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/consultas/${consulta.id}`, {
        operacionBuscadaCodigo: operacion || undefined,
        presupuestoMonto: numero(presupuesto),
        presupuestoMonedaCodigo: presupuesto.trim() ? moneda : undefined,
        ubicacionBuscada: zona.trim() || undefined,
        ambientes: numero(ambientes),
        dormitorios: numero(dormitorios),
        banos: numero(banos),
        cochera: cochera === '' ? undefined : cochera === 'si',
        prioridadCodigo: prioridad || undefined,
        origenCodigo: origen || undefined,
        proximaAccion: proximaAccion.trim() || undefined,
        proximaAccionFecha: proximaAccionFecha || undefined,
      });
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
      <DialogContent title="Editar consulta">
        <DialogBody>
          <div className={`${styles.form} ${styles.formGrilla}`}>
            <label>
              Operación
              <select value={operacion} onChange={(e) => setOperacion(e.target.value)}>
                <option value="">Sin definir</option>
                {TIPOS_OPERACION.map((t) => (
                  <option key={t.codigo} value={t.codigo}>
                    {t.boton}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Zona
              <input value={zona} onChange={(e) => setZona(e.target.value)} />
            </label>
            <label>
              Presupuesto
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={presupuesto}
                onChange={(e) => setPresupuesto(e.target.value)}
              />
            </label>
            <label>
              Moneda
              <select value={moneda} onChange={(e) => setMoneda(e.target.value)}>
                <option value="USD">USD</option>
                <option value="ARS">ARS</option>
              </select>
            </label>
            <label>
              Ambientes
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={ambientes}
                onChange={(e) => setAmbientes(e.target.value)}
              />
            </label>
            <label>
              Dormitorios
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={dormitorios}
                onChange={(e) => setDormitorios(e.target.value)}
              />
            </label>
            <label>
              Baños
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={banos}
                onChange={(e) => setBanos(e.target.value)}
              />
            </label>
            <label>
              Cochera
              <select value={cochera} onChange={(e) => setCochera(e.target.value)}>
                <option value="">Sin indicar</option>
                <option value="si">Sí</option>
                <option value="no">No</option>
              </select>
            </label>
            <label>
              Prioridad
              <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)}>
                <option value="">Sin indicar</option>
                {prioridades.map((p) => (
                  <option key={p.id} value={p.codigo}>
                    {p.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            <label>
              De dónde vino
              <select value={origen} onChange={(e) => setOrigen(e.target.value)}>
                <option value="">Sin indicar</option>
                {origenes.map((o) => (
                  <option key={o.id} value={o.codigo}>
                    {o.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.formAncho}>
              Próxima acción
              <input
                value={proximaAccion}
                onChange={(e) => setProximaAccion(e.target.value)}
                placeholder="Ej.: mandarle opciones en Melipal"
              />
            </label>
            <label>
              Para el
              <input
                type="date"
                value={proximaAccionFecha}
                onChange={(e) => setProximaAccionFecha(e.target.value)}
              />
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

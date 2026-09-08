'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Lead } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../leads/leads.module.css';

const HOY = () => new Date().toISOString().slice(0, 10);

/** Alta manual de Consulta (docs/01_5_DOMAIN_MODEL.md v1.4: puede o no tener Lead). */
export function NuevaConsultaButton({ contactoId, leadsDelContacto }: { contactoId: string; leadsDelContacto: Lead[] }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [abierto, setAbierto] = useState(false);
  const [canales, setCanales] = useState<CatalogoValor[]>([]);
  const [operaciones, setOperaciones] = useState<CatalogoValor[]>([]);
  const [monedas, setMonedas] = useState<CatalogoValor[]>([]);
  const [leadId, setLeadId] = useState('');
  const [canalOrigenCodigo, setCanalOrigenCodigo] = useState('');
  const [operacionBuscadaCodigo, setOperacionBuscadaCodigo] = useState('');
  const [ubicacionBuscada, setUbicacionBuscada] = useState('');
  const [presupuestoMonto, setPresupuestoMonto] = useState('');
  const [presupuestoMonedaCodigo, setPresupuestoMonedaCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/canal_comunicacion').then(setCanales).catch(() => setCanales([]));
    apiGet<CatalogoValor[]>('/catalogos/operacion_buscada').then(setOperaciones).catch(() => setOperaciones([]));
    apiGet<CatalogoValor[]>('/catalogos/moneda').then(setMonedas).catch(() => setMonedas([]));
  }, [abierto]);

  async function crear() {
    if (!actorId) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost(
        '/consultas',
        {
          contactoId,
          leadId: leadId || undefined,
          fecha: HOY(),
          canalOrigenCodigo: canalOrigenCodigo || undefined,
          operacionBuscadaCodigo: operacionBuscadaCodigo || undefined,
          ubicacionBuscada: ubicacionBuscada || undefined,
          presupuestoMonto: presupuestoMonto ? Number(presupuestoMonto) : undefined,
          presupuestoMonedaCodigo: presupuestoMonedaCodigo || undefined,
        },
        actorId,
      );
      setAbierto(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la Consulta.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="secondary">Nueva Consulta</Button>
      </DialogTrigger>
      <DialogContent title="Nueva Consulta">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Lead (opcional — puede quedar sin Lead)
              <select value={leadId} onChange={(e) => setLeadId(e.target.value)}>
                <option value="">Sin Lead</option>
                {leadsDelContacto.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.origen.etiqueta} — {lead.estado.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Canal
              <select value={canalOrigenCodigo} onChange={(e) => setCanalOrigenCodigo(e.target.value)}>
                <option value="">Sin definir</option>
                {canales.map((c) => (
                  <option key={c.id} value={c.codigo}>
                    {c.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Operación buscada
              <select value={operacionBuscadaCodigo} onChange={(e) => setOperacionBuscadaCodigo(e.target.value)}>
                <option value="">Sin definir</option>
                {operaciones.map((o) => (
                  <option key={o.id} value={o.codigo}>
                    {o.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ubicación buscada
              <input value={ubicacionBuscada} onChange={(e) => setUbicacionBuscada(e.target.value)} />
            </label>
            <label>
              Presupuesto
              <input type="number" min={0} value={presupuestoMonto} onChange={(e) => setPresupuestoMonto(e.target.value)} />
            </label>
            <label>
              Moneda
              <select value={presupuestoMonedaCodigo} onChange={(e) => setPresupuestoMonedaCodigo(e.target.value)}>
                <option value="">Sin definir</option>
                {monedas.map((m) => (
                  <option key={m.id} value={m.codigo}>
                    {m.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={enviando} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear Consulta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

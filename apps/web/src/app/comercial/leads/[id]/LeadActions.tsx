'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { CatalogoValor, Lead, Usuario } from '@/shared/lib/api/types';
import { Button, Card } from '@/shared/ui';
import styles from '../leads.module.css';

/**
 * Cambiar estado / asignar agente de un Lead. La transición válida la
 * valida `apps/api` (docs/02_DATABASE_DESIGN.md §29.13 punto 21) — acá no
 * se duplica esa regla, solo se muestra el error si el backend la rechaza.
 */
export function LeadActions({ lead, usuarios }: { lead: Lead; usuarios: Usuario[] }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [estados, setEstados] = useState<CatalogoValor[]>([]);
  const [motivos, setMotivos] = useState<CatalogoValor[]>([]);
  const [estadoCodigo, setEstadoCodigo] = useState(lead.estado.codigo);
  const [motivoCodigo, setMotivoCodigo] = useState('');
  const [agenteId, setAgenteId] = useState(lead.agenteAsignadoId ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/estado_lead').then(setEstados).catch(() => setEstados([]));
    apiGet<CatalogoValor[]>('/catalogos/motivo_perdida_lead').then(setMotivos).catch(() => setMotivos([]));
  }, []);

  async function cambiarEstado() {
    if (!actorId) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(
        `/leads/${lead.id}/estado`,
        { estadoCodigo, motivoPerdidaCodigo: estadoCodigo === 'perdido' ? motivoCodigo : undefined },
        actorId,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado.');
    } finally {
      setEnviando(false);
    }
  }

  async function asignarAgente() {
    if (!actorId || !agenteId) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/leads/${lead.id}/agente`, { agenteAsignadoId: agenteId }, actorId);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo asignar el agente.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card title="Acciones">
      <div className={styles.form}>
        <label>
          Estado
          <select value={estadoCodigo} onChange={(e) => setEstadoCodigo(e.target.value)}>
            {estados.map((e) => (
              <option key={e.id} value={e.codigo}>
                {e.etiqueta}
              </option>
            ))}
          </select>
        </label>
        {estadoCodigo === 'perdido' && (
          <label>
            Motivo de pérdida
            <select value={motivoCodigo} onChange={(e) => setMotivoCodigo(e.target.value)}>
              <option value="">Elegir…</option>
              {motivos.map((m) => (
                <option key={m.id} value={m.codigo}>
                  {m.etiqueta}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button
          variant="secondary"
          disabled={enviando || estadoCodigo === lead.estado.codigo || (estadoCodigo === 'perdido' && !motivoCodigo)}
          onClick={cambiarEstado}
        >
          Cambiar estado
        </Button>

        <label>
          Agente asignado
          <select value={agenteId} onChange={(e) => setAgenteId(e.target.value)}>
            <option value="">Sin asignar</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombreCompleto}
              </option>
            ))}
          </select>
        </label>
        <Button variant="secondary" disabled={enviando || !agenteId || agenteId === lead.agenteAsignadoId} onClick={asignarAgente}>
          Asignar agente
        </Button>

        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Card>
  );
}

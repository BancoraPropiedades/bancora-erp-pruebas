'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { CatalogoValor, Lead } from '@/shared/lib/api/types';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import { Button, Card } from '@/shared/ui';
import styles from '../leads.module.css';

/**
 * Cambiar estado / asignar agente de un Lead. La transición válida la
 * valida `apps/api` (docs/02_DATABASE_DESIGN.md §29.13 punto 21) — acá no
 * se duplica esa regla, solo se muestra el error si el backend la rechaza.
 *
 * Resuelve sus propios Usuarios (`useUsuarios()`) en vez de recibirlos
 * como prop del Server Component padre — `GET /usuarios` ya no es
 * público (feat/auth-mvp) y la cookie `HttpOnly` de sesión solo la
 * adjunta el navegador.
 */
export function LeadActions({ lead }: { lead: Lead }) {
  const router = useRouter();
  const { usuarios } = useUsuarios();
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
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(
        `/leads/${lead.id}/estado`,
        { estadoCodigo, motivoPerdidaCodigo: estadoCodigo === 'perdido' ? motivoCodigo : undefined },
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado.');
    } finally {
      setEnviando(false);
    }
  }

  async function asignarAgente() {
    if (!agenteId) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/leads/${lead.id}/agente`, { agenteAsignadoId: agenteId });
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

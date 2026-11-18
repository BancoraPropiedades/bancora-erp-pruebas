'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { CatalogoValor, Consulta } from '@/shared/lib/api/types';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import { Button, Card } from '@/shared/ui';
import styles from '../consultas.module.css';

/**
 * Etapa y agente de una Consulta (2026-11-18: lo que antes estaba en el
 * Lead). Qué transición es válida lo decide `apps/api`; acá solo se
 * muestra el error si la rechaza. Resuelve sus propios usuarios
 * (`useUsuarios()`): `GET /usuarios` pide la cookie de sesión del navegador.
 */
export function ConsultaActions({ consulta }: { consulta: Consulta }) {
  const router = useRouter();
  const { usuarios } = useUsuarios();
  const [estados, setEstados] = useState<CatalogoValor[]>([]);
  const [motivos, setMotivos] = useState<CatalogoValor[]>([]);
  const [estadoCodigo, setEstadoCodigo] = useState(consulta.estado.codigo);
  const [motivoCodigo, setMotivoCodigo] = useState('');
  const [agenteId, setAgenteId] = useState(consulta.agenteAsignadoId ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/estado_consulta')
      .then(setEstados)
      .catch(() => setEstados([]));
    apiGet<CatalogoValor[]>('/catalogos/motivo_perdida_lead')
      .then(setMotivos)
      .catch(() => setMotivos([]));
  }, []);

  async function enviar(accion: () => Promise<unknown>, mensajeError: string) {
    setEnviando(true);
    setError(null);
    try {
      await accion();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : mensajeError);
    } finally {
      setEnviando(false);
    }
  }

  const perdida = estadoCodigo === 'perdida';

  return (
    <Card title="Etapa y responsable">
      <div className={styles.form}>
        <label>
          Etapa
          <select value={estadoCodigo} onChange={(e) => setEstadoCodigo(e.target.value)}>
            {estados.map((e) => (
              <option key={e.id} value={e.codigo}>
                {e.etiqueta}
              </option>
            ))}
          </select>
        </label>
        {perdida && (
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
          disabled={
            enviando || estadoCodigo === consulta.estado.codigo || (perdida && !motivoCodigo)
          }
          onClick={() =>
            enviar(
              () =>
                apiPatch(`/consultas/${consulta.id}/estado`, {
                  estadoCodigo,
                  motivoPerdidaCodigo: perdida ? motivoCodigo : undefined,
                }),
              'No se pudo cambiar la etapa.',
            )
          }
        >
          Cambiar etapa
        </Button>

        <label>
          La sigue
          <select value={agenteId} onChange={(e) => setAgenteId(e.target.value)}>
            <option value="">Sin asignar</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombreCompleto}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="secondary"
          disabled={enviando || !agenteId || agenteId === consulta.agenteAsignadoId}
          onClick={() =>
            enviar(
              () => apiPatch(`/consultas/${consulta.id}/agente`, { agenteAsignadoId: agenteId }),
              'No se pudo asignar.',
            )
          }
        >
          Asignar
        </Button>

        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Card>
  );
}

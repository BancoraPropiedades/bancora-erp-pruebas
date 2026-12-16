'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { CatalogoValor, Consulta } from '@/shared/lib/api/types';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import { ESTADOS_CONSULTA_CERRADOS } from '@/shared/lib/consultas';
import styles from './ficha.module.css';

/** El embudo en orden; Pausada va al final porque es un desvío, no un paso. */
const ORDEN = ['nueva', 'contactada', 'activa', 'propuesta', 'negociacion', 'ganada', 'perdida', 'pausada'];

/**
 * Etapa y responsable de una consulta (rediseño 2026-12, pantalla 9): un
 * toque y queda guardado. Qué transición vale lo decide la API; si la
 * rechaza, se muestra su mensaje.
 */
export function EtapaConsulta({ consulta }: { consulta: Consulta }) {
  const router = useRouter();
  const { usuarios } = useUsuarios();
  const [estados, setEstados] = useState<CatalogoValor[]>([]);
  const [motivos, setMotivos] = useState<CatalogoValor[]>([]);
  const [etapa, setEtapa] = useState(consulta.estado.codigo);
  const [agente, setAgente] = useState(consulta.agenteAsignadoId ?? '');
  const [pidiendoMotivo, setPidiendoMotivo] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [estadoGuardado, setEstadoGuardado] = useState<string>('Se guarda solo al cambiar');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/estado_consulta')
      .then((lista) =>
        setEstados(
          lista
            .filter((e) => ORDEN.includes(e.codigo))
            .sort((a, b) => ORDEN.indexOf(a.codigo) - ORDEN.indexOf(b.codigo)),
        ),
      )
      .catch(() => setEstados([]));
    apiGet<CatalogoValor[]>('/catalogos/motivo_perdida_lead')
      .then(setMotivos)
      .catch(() => setMotivos([]));
  }, []);

  useEffect(() => {
    setEtapa(consulta.estado.codigo);
    setAgente(consulta.agenteAsignadoId ?? '');
  }, [consulta.estado.codigo, consulta.agenteAsignadoId]);

  const cerrada = ESTADOS_CONSULTA_CERRADOS.has(consulta.estado.codigo);

  async function guardar(accion: () => Promise<unknown>, revertir: () => void) {
    setEnviando(true);
    setError(null);
    setEstadoGuardado('Guardando…');
    try {
      await accion();
      setEstadoGuardado('Guardado');
      router.refresh();
    } catch (err) {
      revertir();
      setEstadoGuardado('Se guarda solo al cambiar');
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  function elegirEtapa(codigo: string) {
    if (codigo === etapa || enviando) return;
    if (codigo === 'perdida') {
      setPidiendoMotivo(true);
      return;
    }
    setPidiendoMotivo(false);
    const anterior = etapa;
    setEtapa(codigo);
    void guardar(
      () => apiPatch(`/consultas/${consulta.id}/estado`, { estadoCodigo: codigo }),
      () => setEtapa(anterior),
    );
  }

  function marcarPerdida() {
    const anterior = etapa;
    setEtapa('perdida');
    setPidiendoMotivo(false);
    void guardar(
      () =>
        apiPatch(`/consultas/${consulta.id}/estado`, {
          estadoCodigo: 'perdida',
          motivoPerdidaCodigo: motivo,
        }),
      () => setEtapa(anterior),
    );
  }

  function elegirAgente(id: string) {
    if (!id || id === agente) return;
    const anterior = agente;
    setAgente(id);
    void guardar(
      () => apiPatch(`/consultas/${consulta.id}/agente`, { agenteAsignadoId: id }),
      () => setAgente(anterior),
    );
  }

  return (
    <section className={styles.tarjeta} aria-label="Etapa y responsable">
      <div className={styles.etapaFila}>
        <div className={styles.etapaBloque}>
          <span className={styles.rotulo}>Etapa</span>
          <div className={styles.pills} role="radiogroup" aria-label="Etapa">
            {estados.map((e) => (
              <button
                key={e.codigo}
                type="button"
                role="radio"
                aria-checked={etapa === e.codigo}
                disabled={cerrada && etapa !== e.codigo}
                className={clsx(
                  styles.pill,
                  etapa === e.codigo && styles.pillActiva,
                  e.codigo === 'perdida' && pidiendoMotivo && styles.pillPendiente,
                )}
                onClick={() => elegirEtapa(e.codigo)}
              >
                {e.etiqueta}
              </button>
            ))}
          </div>
        </div>
        <label className={styles.agenteBloque}>
          <span className={styles.rotulo}>La sigue</span>
          <select
            value={agente}
            onChange={(e) => elegirAgente(e.target.value)}
            disabled={enviando}
          >
            {!agente && <option value="">Sin asignar</option>}
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombreCompleto}
              </option>
            ))}
          </select>
        </label>
      </div>
      {pidiendoMotivo && (
        <div className={styles.motivo}>
          <label>
            ¿Por qué se perdió?
            <select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
              <option value="">Elegir…</option>
              {motivos.map((m) => (
                <option key={m.id} value={m.codigo}>
                  {m.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={styles.botonPeligro}
            disabled={!motivo || enviando}
            onClick={marcarPerdida}
          >
            Marcar como perdida
          </button>
          <button type="button" className={styles.botonTexto} onClick={() => setPidiendoMotivo(false)}>
            Cancelar
          </button>
        </div>
      )}
      <p className={clsx(styles.nota, error && styles.error)} aria-live="polite">
        {cerrada && !error
          ? 'La consulta está cerrada: ya no cambia de etapa.'
          : (error ?? estadoGuardado)}
      </p>
    </section>
  );
}

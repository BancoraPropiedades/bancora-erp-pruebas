'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { CatalogoValor, Oferta } from '@/shared/lib/api/types';
import { Button, Card } from '@/shared/ui';
import styles from '../oferta-form.module.css';

export function OfertaActions({ oferta }: { oferta: Oferta }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [estados, setEstados] = useState<CatalogoValor[]>([]);
  const [precio, setPrecio] = useState(oferta.precio);
  const [estadoPublicacionCodigo, setEstadoPublicacionCodigo] = useState(oferta.estadoPublicacion.codigo);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<CatalogoValor[]>('/catalogos/estado_publicacion_oferta').then(setEstados).catch(() => setEstados([]));
  }, []);

  async function guardar() {
    if (!actorId) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/ofertas/${oferta.id}`, { precio: Number(precio), estadoPublicacionCodigo }, actorId);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la Oferta.');
    } finally {
      setEnviando(false);
    }
  }

  async function finalizar() {
    if (!actorId) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/ofertas/${oferta.id}/finalizar`, {}, actorId);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo finalizar la vigencia.');
    } finally {
      setEnviando(false);
    }
  }

  if (oferta.vigenteHasta) {
    return (
      <Card title="Acciones">
        <p className={styles.subtitle}>Esta Oferta ya finalizó su vigencia — no admite más ediciones.</p>
      </Card>
    );
  }

  return (
    <Card title="Acciones">
      <div className={styles.form}>
        <label>
          Precio
          <input type="number" value={precio} onChange={(e) => setPrecio(e.target.value)} min={0} />
        </label>
        <label>
          Estado de publicación
          <select value={estadoPublicacionCodigo} onChange={(e) => setEstadoPublicacionCodigo(e.target.value)}>
            {estados.map((e) => (
              <option key={e.id} value={e.codigo}>
                {e.etiqueta}
              </option>
            ))}
          </select>
        </label>
        <Button variant="secondary" disabled={enviando} onClick={guardar}>
          Guardar cambios
        </Button>
        <Button variant="danger" disabled={enviando} onClick={finalizar}>
          Finalizar vigencia
        </Button>
        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Card>
  );
}

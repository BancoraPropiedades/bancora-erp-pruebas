'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import type { Consulta } from '@/shared/lib/api/types';
import { HistorialVersiones } from '@/features/historial/HistorialVersiones';
import { Button, Card } from '@/shared/ui';
import formStyles from '../consultas.module.css';
import styles from './consulta-detail.module.css';

export const MAX_OBSERVACIONES = 5000;

/**
 * Lo que contó el contacto, en sus palabras (era la "descripción" del Lead
 * hasta 2026-11-18). Se edita en el lugar y la versión anterior queda en
 * el historial.
 */
export function ObservacionesConsulta({ consulta }: { consulta: Consulta }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(consulta.observaciones ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/consultas/${consulta.id}`, { observaciones: texto });
      setEditando(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  function cancelar() {
    setTexto(consulta.observaciones ?? '');
    setError(null);
    setEditando(false);
  }

  return (
    <Card title="Qué contó" className={styles.descripcion}>
      {editando ? (
        <div className={formStyles.form}>
          <textarea
            rows={6}
            maxLength={MAX_OBSERVACIONES}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Qué pidió, plazos, cómo prefiere que lo contacten…"
            autoFocus
          />
          {error && <p className={formStyles.error}>{error}</p>}
          <div className={styles.descripcionAcciones}>
            <Button variant="ghost" size="sm" onClick={cancelar} disabled={enviando}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={guardar}
              disabled={enviando || texto === (consulta.observaciones ?? '')}
            >
              {enviando ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {consulta.observaciones ? (
            <p className={styles.descripcionTexto}>{consulta.observaciones}</p>
          ) : (
            <p className={styles.empty}>Todavía no se anotó qué contó.</p>
          )}
          <div className={styles.descripcionAcciones}>
            <HistorialVersiones
              entidadTipo="CONSULTA"
              entidadId={consulta.id}
              textoBoton="Ver versiones anteriores"
            />
            <Button variant="secondary" size="sm" onClick={() => setEditando(true)}>
              {consulta.observaciones ? 'Editar' : 'Agregar'}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

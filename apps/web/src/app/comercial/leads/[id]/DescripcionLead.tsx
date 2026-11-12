'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import type { Lead } from '@/shared/lib/api/types';
import { HistorialVersiones } from '@/features/historial/HistorialVersiones';
import { Button, Card } from '@/shared/ui';
import formStyles from '../leads.module.css';
import styles from './lead-detail.module.css';

export const MAX_DESCRIPCION_LEAD = 5000;

/**
 * Qué pidió el contacto (2026-10-28). Sin esto el Lead era solo un
 * registro de llamadas; acá se lee y se corrige en el lugar.
 */
export function DescripcionLead({ lead }: { lead: Lead }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(lead.descripcion ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/leads/${lead.id}`, { descripcion: texto });
      setEditando(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la descripción.');
    } finally {
      setEnviando(false);
    }
  }

  function cancelar() {
    setTexto(lead.descripcion ?? '');
    setError(null);
    setEditando(false);
  }

  return (
    <Card title="Qué busca" className={styles.descripcion}>
      {editando ? (
        <div className={formStyles.form}>
          <textarea
            rows={6}
            maxLength={MAX_DESCRIPCION_LEAD}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Qué pidió, para qué operación, zona, presupuesto, plazos, cómo prefiere que lo contacten…"
            autoFocus
          />
          {error && <p className={formStyles.error}>{error}</p>}
          <div className={styles.descripcionAcciones}>
            <Button variant="ghost" size="sm" onClick={cancelar} disabled={enviando}>
              Cancelar
            </Button>
            <Button variant="primary" size="sm" onClick={guardar} disabled={enviando || texto === (lead.descripcion ?? '')}>
              {enviando ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {lead.descripcion ? (
            <p className={styles.descripcionTexto}>{lead.descripcion}</p>
          ) : (
            <p className={styles.empty}>Todavía no se cargó qué busca este contacto.</p>
          )}
          <div className={styles.descripcionAcciones}>
            {lead.descripcion && <HistorialVersiones entidadTipo="LEAD" entidadId={lead.id} textoBoton="Ver versiones anteriores" />}
            <Button variant="secondary" size="sm" onClick={() => setEditando(true)}>
              {lead.descripcion ? 'Editar' : 'Agregar descripción'}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPost } from '@/shared/lib/api/client';
import type { Contacto } from '@/shared/lib/api/types';
import { Button } from '@/shared/ui';
import styles from '../contacto-detail.module.css';

/** Genera (o regenera) el resumen de Gemini a partir del historial estructurado del Contacto — a demanda, nunca automático. */
export function GenerarResumenIaButton({ contactoId, tieneResumen }: { contactoId: string; tieneResumen: boolean }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPost<Contacto>(`/contactos/${contactoId}/resumen-ia`, {});
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar el resumen.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      <Button variant="ghost" disabled={enviando} onClick={generar}>
        {enviando ? 'Generando…' : tieneResumen ? 'Regenerar resumen con IA' : 'Generar resumen con IA'}
      </Button>
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}

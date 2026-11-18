'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import type { Oferta } from '@/shared/lib/api/types';
import { Button, Card } from '@/shared/ui';
import { EditarOfertaButton } from '../OfertaFormButton';
import styles from '../oferta-form.module.css';

export function OfertaActions({ oferta }: { oferta: Oferta }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function finalizar() {
    if (!window.confirm('¿Finalizar la vigencia de esta oferta? Ya no se podrá editar.')) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/ofertas/${oferta.id}/finalizar`, {});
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
        <EditarOfertaButton oferta={oferta} />
        <Button variant="danger" disabled={enviando} onClick={finalizar}>
          Finalizar vigencia
        </Button>
        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Card>
  );
}

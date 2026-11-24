'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPut } from '@/shared/lib/api/client';
import { Button } from '@/shared/ui';
import { EtiquetaChip } from './EtiquetaChip';
import { EtiquetasSelector } from './EtiquetasSelector';
import styles from './etiquetas.module.css';

/**
 * Etiquetas del contacto en su ficha (2026-11-24): se ven como chips y se
 * cambian ahí mismo. Guardar deja exactamente las elegidas; las que se
 * sacan quedan en el historial con su fecha.
 */
export function EtiquetasContacto({
  contactoId,
  etiquetas,
}: {
  contactoId: string;
  etiquetas: { codigo: string; etiqueta: string }[];
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [codigos, setCodigos] = useState(etiquetas.map((e) => e.codigo));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setGuardando(true);
    setError(null);
    try {
      await apiPut(`/etiquetas-contacto/${contactoId}`, { codigos });
      setEditando(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las etiquetas.');
    } finally {
      setGuardando(false);
    }
  }

  if (editando) {
    return (
      <div className={styles.editor}>
        <EtiquetasSelector value={codigos} onChange={setCodigos} autoFocus />
        <div className={styles.editorAcciones}>
          <Button size="sm" variant="primary" onClick={guardar} disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar etiquetas'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setCodigos(etiquetas.map((e) => e.codigo));
              setEditando(false);
            }}
          >
            Cancelar
          </Button>
        </div>
        {error && <p className={styles.error}>{error}</p>}
      </div>
    );
  }

  return (
    <div className={styles.enLinea}>
      {etiquetas.map((e) => (
        <EtiquetaChip key={e.codigo} codigo={e.codigo}>
          {e.etiqueta}
        </EtiquetaChip>
      ))}
      <button type="button" className={styles.agregar} onClick={() => setEditando(true)}>
        {etiquetas.length ? 'Editar etiquetas' : '+ Etiqueta'}
      </button>
    </div>
  );
}

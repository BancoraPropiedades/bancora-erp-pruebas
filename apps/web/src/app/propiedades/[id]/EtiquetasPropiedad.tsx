'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import type { Propiedad } from '@/shared/lib/api/types';
import styles from './propiedad-detail.module.css';

/**
 * Etiquetas libres de la Propiedad (2026-12-14): se escribe y Enter (o coma)
 * la agrega; × la saca. Sugiere las que ya se usaron en otras propiedades.
 */
export function EtiquetasPropiedad({ propiedad }: { propiedad: Propiedad }) {
  const router = useRouter();
  const clave = (propiedad.etiquetas ?? []).join('\n');
  const [lista, setLista] = useState<string[]>(propiedad.etiquetas ?? []);
  const [texto, setTexto] = useState('');
  const [usadas, setUsadas] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setLista(clave ? clave.split('\n') : []), [clave]);

  async function guardar(nueva: string[], limpiar: boolean) {
    setGuardando(true);
    setError(null);
    try {
      const p = await apiPatch<Propiedad>(`/propiedades/${propiedad.id}`, { etiquetas: nueva });
      setLista(p.etiquetas ?? []);
      if (limpiar) setTexto('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las etiquetas.');
    } finally {
      setGuardando(false);
    }
  }

  function agregar() {
    const nuevas = texto
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (nuevas.length && !guardando) void guardar([...lista, ...nuevas], true);
  }

  return (
    <div className={styles.etiquetas}>
      {lista.map((e) => (
        <span key={e} className={styles.chip}>
          {e}
          <button
            type="button"
            className={styles.chipQuitar}
            aria-label={`Sacar la etiqueta ${e}`}
            disabled={guardando}
            onClick={() =>
              void guardar(
                lista.filter((x) => x !== e),
                false,
              )
            }
          >
            ×
          </button>
        </span>
      ))}
      <input
        className={styles.chipNuevo}
        value={texto}
        maxLength={40}
        readOnly={guardando}
        placeholder="+ etiqueta"
        aria-label="Agregar etiqueta"
        autoComplete="off"
        list="etiquetas-propiedad"
        onFocus={() => {
          if (!usadas.length)
            apiGet<string[]>('/propiedades/etiquetas')
              .then(setUsadas)
              .catch(() => undefined);
        }}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={agregar}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            agregar();
          } else if (e.key === 'Escape') {
            setTexto('');
            setError(null);
          }
        }}
      />
      <datalist id="etiquetas-propiedad">
        {usadas
          .filter((u) => !lista.includes(u))
          .map((u) => (
            <option key={u} value={u} />
          ))}
      </datalist>
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

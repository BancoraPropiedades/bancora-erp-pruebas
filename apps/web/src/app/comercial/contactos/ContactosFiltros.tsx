'use client';

import clsx from 'clsx';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { colorEtiqueta } from '@/features/etiquetas/EtiquetaChip';
import type { CatalogoValor } from '@/shared/lib/api/types';
import styles from './contactos.module.css';

/**
 * Búsqueda + filtro por etiquetas del listado de Contactos (2026-11-24: se
 * pueden elegir varias; trae a quien tenga cualquiera de ellas). Tocar una
 * etiqueta aplica el filtro al instante; el texto, con Enter. Todo vuelve a
 * la página 1 (la página vive en la URL, junto con `q` y `rol`).
 */
export function ContactosFiltros({
  roles,
  q,
  rol,
}: {
  roles: CatalogoValor[];
  q: string;
  rol: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [texto, setTexto] = useState(q);
  const elegidas = rol ? rol.split(',').filter(Boolean) : [];

  function ir(nuevoTexto: string, etiquetas: string[]) {
    const params = new URLSearchParams();
    if (nuevoTexto.trim()) params.set('q', nuevoTexto.trim());
    if (etiquetas.length) params.set('rol', etiquetas.join(','));
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  function buscar(e: FormEvent) {
    e.preventDefault();
    ir(texto, elegidas);
  }

  const alternar = (codigo: string) =>
    ir(
      texto,
      elegidas.includes(codigo) ? elegidas.filter((c) => c !== codigo) : [...elegidas, codigo],
    );

  return (
    <div className={styles.filtrosBloque}>
      <form className={styles.searchRow} onSubmit={buscar}>
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar por nombre, documento, teléfono o email…"
        />
      </form>
      <div className={styles.etiquetasFiltro} role="group" aria-label="Filtrar por etiquetas">
        {roles.map((r) => {
          const activa = elegidas.includes(r.codigo);
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={activa}
              className={clsx(
                styles.etiquetaFiltro,
                activa && colorEtiqueta(r.codigo),
                activa && styles.etiquetaFiltroActiva,
              )}
              onClick={() => alternar(r.codigo)}
            >
              {r.etiqueta}
            </button>
          );
        })}
        {elegidas.length > 0 && (
          <button type="button" className={styles.limpiarEtiquetas} onClick={() => ir(texto, [])}>
            Quitar filtro
          </button>
        )}
      </div>
    </div>
  );
}

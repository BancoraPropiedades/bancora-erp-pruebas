'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { CatalogoValor } from '@/shared/lib/api/types';
import styles from './contactos.module.css';

/**
 * Búsqueda + filtro por rol del listado de Contactos. Cambiar el rol aplica
 * el filtro al instante; el texto, con Enter. Cualquier cambio vuelve a la
 * página 1 (la página vive en la URL, junto con `q` y `rol`).
 */
export function ContactosFiltros({ roles, q, rol }: { roles: CatalogoValor[]; q: string; rol: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [texto, setTexto] = useState(q);

  function ir(nuevoTexto: string, nuevoRol: string) {
    const params = new URLSearchParams();
    if (nuevoTexto.trim()) params.set('q', nuevoTexto.trim());
    if (nuevoRol) params.set('rol', nuevoRol);
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  function buscar(e: FormEvent) {
    e.preventDefault();
    ir(texto, rol);
  }

  return (
    <form className={styles.searchRow} onSubmit={buscar}>
      <input
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Buscar por nombre, documento, teléfono o email…"
      />
      <select value={rol} onChange={(e) => ir(texto, e.target.value)} aria-label="Filtrar por rol">
        <option value="">Todos los roles</option>
        {roles.map((r) => (
          <option key={r.id} value={r.codigo}>
            {r.etiqueta}
          </option>
        ))}
      </select>
    </form>
  );
}

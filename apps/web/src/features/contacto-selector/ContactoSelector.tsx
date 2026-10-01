'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { Contacto } from '@/shared/lib/api/types';
import styles from './ContactoSelector.module.css';

const MAX_RESULTADOS = 10;
const ESPERA_MS = 250;

/**
 * Selector de Contacto con búsqueda (2026-10-01). Reemplaza a los `<select>`
 * que cargaban `GET /contactos` sin filtros y solo recibían los primeros 50
 * por nombre: acá se busca en todos (nombre, documento, teléfono o email) y
 * se elige uno. Al enfocar sin texto muestra los primeros alfabéticos.
 *
 * Controlado por id: `value` vacío = nada elegido (así el formulario que lo
 * usa puede resetearlo). `excluirIds` oculta contactos ya elegidos en otro
 * campo del mismo formulario (ej. el garante no puede ser el inquilino).
 */
export function ContactoSelector({
  value,
  onChange,
  placeholder = 'Buscar por nombre, documento o teléfono…',
  excluirIds = [],
  textoQuitar = 'Cambiar',
}: {
  value: string;
  onChange: (contactoId: string, contacto: Contacto | null) => void;
  placeholder?: string;
  excluirIds?: string[];
  textoQuitar?: string;
}) {
  const listaId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [seleccionado, setSeleccionado] = useState<Contacto | null>(null);
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [resultados, setResultados] = useState<Contacto[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState(false);
  const [activo, setActivo] = useState(0);

  // El formulario reseteó el valor (ej. después de guardar): limpiar la selección.
  useEffect(() => {
    if (!value) setSeleccionado(null);
  }, [value]);

  // Búsqueda con espera, para no pedir a la API en cada tecla.
  useEffect(() => {
    if (!abierto) return;
    let vigente = true;
    setBuscando(true);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ porPagina: String(MAX_RESULTADOS + excluirIds.length) });
      if (texto.trim()) params.set('q', texto.trim());
      apiGet<Contacto[]>(`/contactos?${params.toString()}`)
        .then((lista) => {
          if (!vigente) return;
          setResultados(lista.filter((c) => !excluirIds.includes(c.id)).slice(0, MAX_RESULTADOS));
          setError(false);
          setActivo(0);
        })
        .catch(() => vigente && setError(true))
        .finally(() => vigente && setBuscando(false));
    }, ESPERA_MS);
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
    // `excluirIds` se compara por contenido: un array nuevo con los mismos ids no debe relanzar la búsqueda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, texto, excluirIds.join(',')]);

  function elegir(contacto: Contacto) {
    setSeleccionado(contacto);
    setAbierto(false);
    setTexto('');
    onChange(contacto.id, contacto);
  }

  function quitar() {
    setSeleccionado(null);
    onChange('', null);
    setAbierto(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function teclas(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAbierto(true);
      setActivo((i) => Math.min(i + 1, Math.max(resultados.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const elegido = resultados[activo];
      if (abierto && elegido) elegir(elegido);
    } else if (e.key === 'Escape' && abierto) {
      e.stopPropagation();
      setAbierto(false);
    }
  }

  if (value && seleccionado) {
    return (
      <div className={styles.selector}>
        <div className={styles.seleccionado}>
          <span>{seleccionado.nombreCompleto}</span>
          <button type="button" className={styles.cambiar} onClick={quitar}>
            {textoQuitar}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.selector}>
      <div className={styles.campo}>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={abierto}
          aria-controls={listaId}
          aria-autocomplete="list"
          autoComplete="off"
          value={texto}
          placeholder={placeholder}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          onKeyDown={teclas}
        />
      </div>
      {abierto && (
        <ul id={listaId} role="listbox" className={styles.lista}>
          {error ? (
            <li className={styles.estado}>No se pudo buscar — probá de nuevo.</li>
          ) : resultados.length === 0 ? (
            <li className={styles.estado}>{buscando ? 'Buscando…' : texto.trim() ? `Sin resultados para "${texto.trim()}".` : 'Sin contactos.'}</li>
          ) : (
            resultados.map((c, i) => (
              <li key={c.id} role="option" aria-selected={i === activo}>
                <button
                  type="button"
                  className={`${styles.opcion} ${i === activo ? styles.opcionActiva : ''}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => elegir(c)}
                >
                  <span>{c.nombreCompleto}</span>
                  <span className={styles.opcionDetalle}>
                    {[c.telefono, c.tipoDocumento?.codigo === 'SIN_DOC' ? null : c.numeroDocumento, c.email].filter(Boolean).join(' · ') || '—'}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

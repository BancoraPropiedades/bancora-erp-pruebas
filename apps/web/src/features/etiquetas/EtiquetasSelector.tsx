'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor } from '@/shared/lib/api/types';
import { EtiquetaChip } from './EtiquetaChip';
import styles from './etiquetas.module.css';

const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/** Las etiquetas existentes (se piden una vez por pantalla). */
let pedido: Promise<CatalogoValor[]> | null = null;
export function cargarEtiquetas(refrescar = false): Promise<CatalogoValor[]> {
  if (refrescar || !pedido) {
    pedido = apiGet<CatalogoValor[]>('/catalogos/rol_contacto').catch(() => {
      pedido = null;
      return [];
    });
  }
  return pedido;
}

/**
 * Etiquetas de un contacto (2026-11-24, pedido del usuario: unificar roles
 * y etiquetas, varias por contacto). Chips con ✕ para sacar; al escribir
 * se filtran las existentes y, si no está, "Crear «…»" la agrega en el
 * momento (cualquier usuario).
 */
export function EtiquetasSelector({
  value,
  onChange,
  autoFocus = false,
}: {
  /** Códigos de las etiquetas elegidas. */
  value: string[];
  onChange: (codigos: string[]) => void;
  autoFocus?: boolean;
}) {
  const [todas, setTodas] = useState<CatalogoValor[]>([]);
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void cargarEtiquetas().then(setTodas);
  }, []);

  // Cerrar la lista al tocar afuera.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [abierto]);

  const elegidas = value.map(
    (c) => todas.find((t) => t.codigo === c) ?? { id: c, codigo: c, etiqueta: c },
  );
  const filtro = normalizar(texto);
  const opciones = useMemo(
    () =>
      todas.filter(
        (t) => !value.includes(t.codigo) && (!filtro || normalizar(t.etiqueta).includes(filtro)),
      ),
    [todas, value, filtro],
  );
  const existeExacta = todas.some((t) => normalizar(t.etiqueta) === filtro);

  function agregar(codigo: string) {
    if (!value.includes(codigo)) onChange([...value, codigo]);
    setTexto('');
  }

  async function crear() {
    const nombre = texto.trim();
    if (nombre.length < 2) return;
    setCreando(true);
    setError(null);
    try {
      const nueva = await apiPost<CatalogoValor>('/etiquetas-contacto', { nombre });
      setTodas(await cargarEtiquetas(true));
      agregar(nueva.codigo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la etiqueta.');
    } finally {
      setCreando(false);
    }
  }

  return (
    <div className={styles.selector} ref={contenedor}>
      <div className={styles.caja} onClick={() => setAbierto(true)}>
        {elegidas.map((e) => (
          <EtiquetaChip
            key={e.codigo}
            codigo={e.codigo}
            onQuitar={() => onChange(value.filter((c) => c !== e.codigo))}
          >
            {e.etiqueta}
          </EtiquetaChip>
        ))}
        <input
          className={styles.entrada}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (opciones[0] && filtro) agregar(opciones[0].codigo);
              else if (filtro && !existeExacta) void crear();
            } else if (e.key === 'Backspace' && !texto && value.length) {
              onChange(value.slice(0, -1));
            } else if (e.key === 'Escape') {
              setAbierto(false);
            }
          }}
          placeholder={value.length ? '+ etiqueta' : 'Cliente, Inversor, Propietario…'}
          aria-label="Agregar etiqueta"
          autoFocus={autoFocus}
        />
      </div>
      {abierto && (opciones.length > 0 || (filtro && !existeExacta)) && (
        <ul className={styles.lista} role="listbox">
          {opciones.slice(0, 12).map((o) => (
            <li key={o.id}>
              <button type="button" className={styles.opcion} onClick={() => agregar(o.codigo)}>
                <EtiquetaChip codigo={o.codigo}>{o.etiqueta}</EtiquetaChip>
              </button>
            </li>
          ))}
          {filtro && !existeExacta && (
            <li>
              <button
                type="button"
                className={styles.opcionCrear}
                onClick={() => void crear()}
                disabled={creando || texto.trim().length < 2}
              >
                {creando ? 'Creando…' : `+ Crear la etiqueta «${texto.trim()}»`}
              </button>
            </li>
          )}
        </ul>
      )}
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}

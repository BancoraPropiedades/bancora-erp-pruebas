'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './edicion-directa.module.css';

type Valor = string | number | null;

interface Props {
  etiqueta: string;
  /** Lo guardado: texto, número (o decimal en texto, como lo manda la API) o vacío. */
  valor: string | number | null | undefined;
  tipo?: 'texto' | 'largo' | 'entero' | 'decimal' | 'opciones';
  opciones?: { valor: string; etiqueta: string }[];
  sugerencias?: string[];
  placeholder?: string;
  obligatorio?: boolean;
  maxLength?: number;
  /** Cómo se lee el valor cuando no se está editando (ej. un monto con puntos). */
  mostrar?: (texto: string) => string;
  /** Solo el control, sin la etiqueta a la vista (queda para lectores de pantalla). */
  sinEtiqueta?: boolean;
  className?: string;
  onGuardar: (valor: Valor) => Promise<unknown>;
}

/** "150.000" es ciento cincuenta mil y "85,5" ochenta y cinco y medio. Null = no es un número. */
export function leerNumero(texto: string): number | null {
  const t = texto.replace(/[\s$]/g, '');
  const normal =
    t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  return /^\d+(\.\d+)?$/.test(normal) ? Number(normal) : null;
}

/**
 * Campo que se edita donde se lee (2026-12-14, pedido del usuario: sin abrir
 * formularios). Se escribe y se guarda solo al salir del campo o con Enter;
 * Esc vuelve a lo guardado. Si falla, lo escrito queda y se ve el motivo.
 */
export function CampoDirecto({
  etiqueta,
  valor,
  tipo = 'texto',
  opciones = [],
  sugerencias,
  placeholder = 'Sin cargar',
  obligatorio,
  maxLength,
  mostrar,
  sinEtiqueta,
  className,
  onGuardar,
}: Props) {
  const numerico = tipo === 'entero' || tipo === 'decimal';
  const crudo = valor === null || valor === undefined ? '' : String(valor);
  const guardado = tipo === 'decimal' ? crudo.replace('.', ',') : crudo;

  const id = useId();
  const base = useRef(guardado);
  const cancelar = useRef(false);
  const [texto, setTexto] = useState(guardado);
  const [enfocado, setEnfocado] = useState(false);
  const [estado, setEstado] = useState<'quieto' | 'guardando' | 'guardado'>('quieto');
  const [error, setError] = useState<string | null>(null);

  // Llegó un valor nuevo del servidor: se muestra, salvo que haya algo escrito sin guardar.
  useEffect(() => {
    const anterior = base.current;
    base.current = guardado;
    setTexto((t) => (t === anterior ? guardado : t));
  }, [guardado]);

  useEffect(() => {
    if (estado !== 'guardado') return;
    const t = setTimeout(() => setEstado('quieto'), 2000);
    return () => clearTimeout(t);
  }, [estado]);

  async function guardar(escrito: string) {
    if (estado === 'guardando') return;
    let limpio = escrito.trim();
    let enviar: Valor = limpio || null;
    if (obligatorio && !limpio) return setError('No puede quedar vacío.');
    if (numerico && limpio) {
      const n = leerNumero(limpio);
      if (n === null) return setError('Tiene que ser un número, por ejemplo 85,5.');
      if (tipo === 'entero' && !Number.isInteger(n))
        return setError('Tiene que ser un número entero.');
      enviar = Math.round(n * 100) / 100;
      limpio = String(enviar).replace('.', ',');
    }
    setError(null);
    setTexto(limpio);
    if (limpio === base.current) return;
    setEstado('guardando');
    try {
      await onGuardar(enviar);
      base.current = limpio;
      setEstado('guardado');
    } catch (err) {
      setEstado('quieto');
      if (tipo === 'opciones') setTexto(base.current);
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    }
  }

  function alSalir() {
    setEnfocado(false);
    if (cancelar.current) {
      cancelar.current = false;
      return;
    }
    void guardar(texto);
  }

  function alTeclear(e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelar.current = true;
      setTexto(base.current);
      setError(null);
      e.currentTarget.blur();
    } else if (e.key === 'Enter' && (tipo !== 'largo' || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      e.currentTarget.blur();
    }
  }

  const comunes = {
    id,
    className: styles.control,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
    // Mientras se guarda no se edita: lo que se escriba ahora no se perdería en silencio.
    disabled: estado === 'guardando',
  };

  return (
    <div className={[styles.campo, className].filter(Boolean).join(' ')}>
      <span className={styles.cabecera}>
        <label htmlFor={id} className={sinEtiqueta ? 'visually-hidden' : styles.etiqueta}>
          {etiqueta}
        </label>
        <span className={styles.estado} role="status">
          {estado === 'guardando' ? 'Guardando…' : estado === 'guardado' ? 'Guardado ✓' : ''}
        </span>
      </span>
      {tipo === 'opciones' ? (
        <select
          {...comunes}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            void guardar(e.target.value);
          }}
        >
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </select>
      ) : tipo === 'largo' ? (
        <textarea
          {...comunes}
          rows={Math.min(
            12,
            Math.max(2, texto.split('\n').length + Math.floor(texto.length / 110)),
          )}
          value={texto}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => setTexto(e.target.value)}
          onFocus={() => setEnfocado(true)}
          onBlur={alSalir}
          onKeyDown={alTeclear}
        />
      ) : (
        <input
          {...comunes}
          inputMode={tipo === 'entero' ? 'numeric' : tipo === 'decimal' ? 'decimal' : undefined}
          autoComplete="off"
          list={sugerencias?.length ? `${id}-lista` : undefined}
          value={!enfocado && !error && texto && mostrar ? mostrar(texto) : texto}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => setTexto(e.target.value)}
          onFocus={() => setEnfocado(true)}
          onBlur={alSalir}
          onKeyDown={alTeclear}
        />
      )}
      {sugerencias && sugerencias.length > 0 && (
        <datalist id={`${id}-lista`}>
          {sugerencias.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {error && (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

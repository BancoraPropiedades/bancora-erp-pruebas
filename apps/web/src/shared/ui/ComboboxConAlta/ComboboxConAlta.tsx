'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { PlusIcon } from '@/shared/lib/icons';
import { Dialog, DialogContent } from '../Dialog/Dialog';
import styles from './ComboboxConAlta.module.css';

const ESPERA_MS = 250;

export interface AltaEnLinea<T> {
  /** Texto de la opción, con su género: "Crear nuevo contacto", "Crear nueva propiedad". */
  textoOpcion: string;
  /** Título del diálogo secundario. */
  titulo: string;
  /**
   * Formulario rápido de alta. Recibe lo que el usuario venía escribiendo
   * (para precargarlo) y avisa con `onCreado` o `onCancelar`. Debe renderizar
   * su propio `DialogBody` + `DialogFooter`.
   */
  formulario: (props: { textoInicial: string; onCreado: (item: T) => void; onCancelar: () => void }) => ReactNode;
}

export interface ComboboxConAltaProps<T> {
  /** Id elegido; vacío = nada elegido (así el formulario que lo usa puede resetearlo). */
  value: string;
  onChange: (id: string, item: T | null) => void;
  /** Busca en la API; `texto` vacío = primeras opciones. */
  buscar: (texto: string) => Promise<T[]>;
  getId: (item: T) => string;
  getEtiqueta: (item: T) => string;
  /** Línea secundaria de cada opción (documento, teléfono, barrio…). */
  getDetalle?: (item: T) => string | null;
  /**
   * Trae un ítem por id (2026-12-14): al editar, el formulario suele tener
   * solo el id. Sin esto, lo ya elegido se veía como un campo vacío.
   */
  cargar?: (id: string) => Promise<T>;
  /** Ítem ya elegido al abrir un formulario de edición. */
  inicial?: T | null;
  placeholder?: string;
  /** Oculta opciones ya usadas en otro campo del mismo formulario. */
  excluirIds?: string[];
  textoQuitar?: string;
  textoVacio?: string;
  maxResultados?: number;
  /** Sin esto no se ofrece "+ Crear nuevo…" (p. ej. si el usuario no tiene permiso). */
  alta?: AltaEnLinea<T>;
}

/**
 * Selector con búsqueda y **creación en línea** (regla del sistema desde
 * 2026-10-07): todo campo que elige una entidad relacionada ofrece al final
 * "+ Crear nuevo …". Abre un diálogo secundario encima del formulario
 * principal —que no se cierra ni pierde lo cargado— y, al guardar, cierra el
 * diálogo y deja elegido lo recién creado. Cada entidad lo envuelve con su
 * búsqueda y su formulario (ver `features/contacto-selector`).
 */
export function ComboboxConAlta<T>({
  value,
  onChange,
  buscar,
  getId,
  getEtiqueta,
  getDetalle,
  cargar,
  inicial = null,
  placeholder = 'Buscar…',
  excluirIds = [],
  textoQuitar = 'Cambiar',
  textoVacio = 'Sin resultados.',
  maxResultados = 10,
  alta,
}: ComboboxConAltaProps<T>) {
  const listaId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [seleccionado, setSeleccionado] = useState<T | null>(inicial);
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [resultados, setResultados] = useState<T[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState(false);
  const [activo, setActivo] = useState(0);
  const [altaAbierta, setAltaAbierta] = useState(false);
  const [textoAlta, setTextoAlta] = useState('');
  const [noCargo, setNoCargo] = useState(false);

  // El formulario reseteó el valor (ej. después de guardar): limpiar la selección.
  useEffect(() => {
    if (!value) setSeleccionado(null);
  }, [value]);

  // El valor vino de afuera (edición, sugerencia, fila que cambió de lugar): buscar su nombre.
  const desactualizado = !!value && !!cargar && (!seleccionado || getId(seleccionado) !== value);
  useEffect(() => {
    if (!desactualizado || !cargar) return;
    let vigente = true;
    setNoCargo(false);
    cargar(value)
      .then((item) => vigente && setSeleccionado(item))
      .catch(() => vigente && setNoCargo(true));
    return () => {
      vigente = false;
    };
    // `cargar` es una función nueva en cada render: solo importa qué id hay que traer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, desactualizado]);

  // Búsqueda con espera, para no pedir a la API en cada tecla.
  useEffect(() => {
    if (!abierto) return;
    let vigente = true;
    setBuscando(true);
    const timer = setTimeout(() => {
      buscar(texto.trim())
        .then((lista) => {
          if (!vigente) return;
          setResultados(lista.filter((item) => !excluirIds.includes(getId(item))).slice(0, maxResultados));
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
    // `buscar`/`getId` suelen ser funciones nuevas en cada render y `excluirIds` se compara
    // por contenido: solo el texto, la apertura y los ids excluidos relanzan la búsqueda.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, texto, excluirIds.join(',')]);

  function elegir(item: T) {
    setSeleccionado(item);
    setAbierto(false);
    setTexto('');
    onChange(getId(item), item);
  }

  function quitar() {
    setSeleccionado(null);
    onChange('', null);
    setAbierto(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function abrirAlta() {
    setTextoAlta(texto.trim());
    setAbierto(false);
    setAltaAbierta(true);
  }

  // La opción de alta va al final y se recorre con el teclado como una más.
  const cantidadOpciones = resultados.length + (alta ? 1 : 0);

  function teclas(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAbierto(true);
      setActivo((i) => Math.min(i + 1, Math.max(cantidadOpciones - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!abierto) return;
      const elegido = resultados[activo];
      if (elegido) elegir(elegido);
      else if (alta && activo === resultados.length) abrirAlta();
    } else if (e.key === 'Escape' && abierto) {
      // Que el Escape cierre la lista y no el diálogo que contiene al selector.
      e.stopPropagation();
      setAbierto(false);
    }
  }

  const dialogoAlta = alta && (
    <Dialog open={altaAbierta} onOpenChange={setAltaAbierta}>
      <DialogContent title={alta.titulo}>
        {altaAbierta &&
          alta.formulario({
            textoInicial: textoAlta,
            onCreado: (item) => {
              setAltaAbierta(false);
              elegir(item);
            },
            onCancelar: () => setAltaAbierta(false),
          })}
      </DialogContent>
    </Dialog>
  );

  if (value && (seleccionado || desactualizado)) {
    return (
      <div className={styles.selector}>
        <div className={styles.seleccionado}>
          <span>
            {seleccionado && !desactualizado
              ? getEtiqueta(seleccionado)
              : noCargo
                ? 'Elegido (no se pudo cargar el nombre)'
                : 'Cargando…'}
          </span>
          <button type="button" className={styles.cambiar} onClick={quitar}>
            {textoQuitar}
          </button>
        </div>
        {dialogoAlta}
      </div>
    );
  }

  const textoEstado = error
    ? 'No se pudo buscar — probá de nuevo.'
    : buscando && resultados.length === 0
      ? 'Buscando…'
      : resultados.length === 0
        ? texto.trim()
          ? `Sin resultados para "${texto.trim()}".`
          : textoVacio
        : null;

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
          {textoEstado && <li className={styles.estado}>{textoEstado}</li>}
          {!error &&
            resultados.map((item, i) => {
              const detalle = getDetalle?.(item);
              return (
                <li key={getId(item)} role="option" aria-selected={i === activo}>
                  <button
                    type="button"
                    className={`${styles.opcion} ${i === activo ? styles.opcionActiva : ''}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => elegir(item)}
                  >
                    <span>{getEtiqueta(item)}</span>
                    {detalle !== undefined && <span className={styles.opcionDetalle}>{detalle || '—'}</span>}
                  </button>
                </li>
              );
            })}
          {alta && (
            <li role="option" aria-selected={activo === resultados.length} className={styles.separadorAlta}>
              <button
                type="button"
                className={`${styles.opcion} ${styles.opcionAlta} ${activo === resultados.length ? styles.opcionActiva : ''}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={abrirAlta}
              >
                <span className={styles.opcionAltaTexto}>
                  <PlusIcon aria-hidden />
                  {alta.textoOpcion}
                  {texto.trim() && <span className={styles.opcionDetalle}>“{texto.trim()}”</span>}
                </span>
              </button>
            </li>
          )}
        </ul>
      )}
      {dialogoAlta}
    </div>
  );
}

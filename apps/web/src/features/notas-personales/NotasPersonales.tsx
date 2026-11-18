'use client';

import clsx from 'clsx';
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import { Button } from '@/shared/ui';
import { AsistenteVoz } from '@/features/asistente-voz/AsistenteVoz';
import { useAperturaRemota } from '@/features/nuevo/nuevo';
import { NotaEditor } from './NotaEditor';
import { claseColor, EditorLista, Paleta } from './piezas';
import type { ColorNota, ItemNota, NotaPersonal } from './tipos';
import styles from './notas.module.css';

/**
 * Notas personales estilo Keep (2026-11-12, fase 7 del plan de mejoras).
 * `contactoId`/`propiedadId`: versión reducida para la ficha de un Contacto
 * o una Propiedad (solo las notas atadas a él, sin buscador ni archivadas).
 * Todas son privadas: cada uno ve solo las suyas.
 */
export function NotasPersonales({ contactoId, propiedadId }: { contactoId?: string; propiedadId?: string } = {}) {
  const enFicha = Boolean(contactoId || propiedadId);
  const [notas, setNotas] = useState<NotaPersonal[] | null>(null);
  const [q, setQ] = useState('');
  const [verArchivadas, setVerArchivadas] = useState(false);
  const [abierta, setAbierta] = useState<NotaPersonal | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (verArchivadas) p.set('archivadas', 'true');
    if (contactoId) p.set('contactoId', contactoId);
    if (propiedadId) p.set('propiedadId', propiedadId);
    apiGet<NotaPersonal[]>(`/notas-personales${p.size ? `?${p.toString()}` : ''}`)
      .then((lista) => {
        setNotas(lista);
        // El editor abierto se refresca con la versión guardada.
        setAbierta((actual) => (actual ? (lista.find((n) => n.id === actual.id) ?? actual) : null));
      })
      .catch(() => setNotas([]));
  }, [q, verArchivadas, contactoId, propiedadId]);

  useEffect(() => {
    const t = setTimeout(recargar, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [recargar, q]);

  async function cambiar(nota: NotaPersonal, cambio: Record<string, unknown>) {
    setError(null);
    try {
      await apiPatch(`/notas-personales/${nota.id}`, cambio);
      recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    }
  }

  const fijadas = notas?.filter((n) => n.fijadaAt && !verArchivadas) ?? [];
  const otras = notas?.filter((n) => !n.fijadaAt || verArchivadas) ?? [];

  return (
    <div>
      {!enFicha && (
        <div className={styles.encabezado}>
          <input className={styles.buscador} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en mis notas…" />
          <Button variant={verArchivadas ? 'secondary' : 'ghost'} onClick={() => setVerArchivadas((v) => !v)}>
            {verArchivadas ? 'Volver a mis notas' : 'Archivadas'}
          </Button>
        </div>
      )}
      {!verArchivadas && <Composer contactoId={contactoId} propiedadId={propiedadId} onCreada={recargar} />}
      {error && <p className={styles.error}>{error}</p>}

      {notas !== null && notas.length === 0 && (
        <p className={styles.vacio}>
          {q ? 'Ninguna nota coincide con la búsqueda.' : verArchivadas ? 'No tenés notas archivadas.' : enFicha ? 'Todavía no tenés notas sobre esto.' : 'Tus notas aparecen acá. Solo las ves vos.'}
        </p>
      )}
      {fijadas.length > 0 && (
        <>
          <p className={styles.seccionTitulo}>Fijadas</p>
          <Grilla notas={fijadas} onAbrir={setAbierta} onCambiar={cambiar} />
          {otras.length > 0 && <p className={styles.seccionTitulo}>Otras</p>}
        </>
      )}
      {otras.length > 0 && <Grilla notas={otras} onAbrir={setAbierta} onCambiar={cambiar} />}

      <NotaEditor nota={abierta} onCerrar={() => setAbierta(null)} onCambio={recargar} />
      {/* Asistente por voz (2026-11-17): solo en la página Mis notas, no en las fichas. */}
      {!enFicha && <AsistenteVoz onGuardado={recargar} />}
    </div>
  );
}

function Grilla({
  notas,
  onAbrir,
  onCambiar,
}: {
  notas: NotaPersonal[];
  onAbrir: (nota: NotaPersonal) => void;
  onCambiar: (nota: NotaPersonal, cambio: Record<string, unknown>) => void;
}) {
  return (
    <div className={styles.grilla}>
      {notas.map((nota) => (
        <Tarjeta key={nota.id} nota={nota} onAbrir={() => onAbrir(nota)} onCambiar={(cambio) => onCambiar(nota, cambio)} />
      ))}
    </div>
  );
}

const MAX_ITEMS_EN_TARJETA = 8;

function Tarjeta({ nota, onAbrir, onCambiar }: { nota: NotaPersonal; onAbrir: () => void; onCambiar: (cambio: Record<string, unknown>) => void }) {
  const items = nota.items ?? [];
  // Pendientes primero, como en Keep; tildar desde la tarjeta guarda enseguida.
  const ordenados = items.map((item, i) => ({ item, i })).sort((a, b) => Number(a.item.hecho) - Number(b.item.hecho));
  const tildar = (i: number, hecho: boolean) => onCambiar({ items: items.map((item, j) => (j === i ? { ...item, hecho } : item)) });
  const vinculo = nota.contacto?.nombreCompleto ?? (nota.propiedad ? `${nota.propiedad.direccionCalle} ${nota.propiedad.direccionAltura}` : null);

  return (
    <article
      className={clsx(styles.tarjeta, claseColor(nota.color))}
      onClick={onAbrir}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onAbrir()}
      tabIndex={0}
      aria-label={nota.titulo ?? 'Nota'}
    >
      <button
        type="button"
        className={clsx(styles.pin, nota.fijadaAt && styles.pinActivo)}
        title={nota.fijadaAt ? 'Desfijar' : 'Fijar'}
        aria-label={nota.fijadaAt ? 'Desfijar' : 'Fijar'}
        onClick={(e) => {
          e.stopPropagation();
          onCambiar({ fijada: !nota.fijadaAt });
        }}
      >
        📌
      </button>
      {nota.titulo && <h3 className={styles.tarjetaTitulo}>{nota.titulo}</h3>}
      {nota.contenido && <p className={styles.tarjetaTexto}>{nota.contenido}</p>}
      {items.length > 0 && (
        <ul className={styles.lista}>
          {ordenados.slice(0, MAX_ITEMS_EN_TARJETA).map(({ item, i }) => (
            <li key={i} className={styles.item} onClick={(e) => e.stopPropagation()}>
              <input type="checkbox" checked={item.hecho} onChange={(e) => tildar(i, e.target.checked)} aria-label={`Tildar ${item.texto}`} />
              <span className={item.hecho ? styles.hecho : undefined}>{item.texto}</span>
            </li>
          ))}
        </ul>
      )}
      {items.length > MAX_ITEMS_EN_TARJETA && <p className={styles.mas}>y {items.length - MAX_ITEMS_EN_TARJETA} ítems más</p>}
      {vinculo && <span className={styles.vinculo}>{vinculo}</span>}
      <div className={styles.acciones} onClick={(e) => e.stopPropagation()}>
        <button type="button" className={styles.accion} onClick={() => onCambiar({ archivada: !nota.archivadaAt })}>
          {nota.archivadaAt ? 'Desarchivar' : 'Archivar'}
        </button>
        <button type="button" className={styles.accion} onClick={onAbrir}>
          Abrir
        </button>
      </div>
    </article>
  );
}

/** "Tomar una nota…": se despliega al tocarla; texto o lista, con color. */
function Composer({ contactoId, propiedadId, onCreada }: { contactoId?: string; propiedadId?: string; onCreada: () => void }) {
  const [abierto, setAbierto] = useState(false);
  useAperturaRemota(contactoId || propiedadId ? undefined : 'nota', () => setAbierto(true));
  const [titulo, setTitulo] = useState('');
  const [contenido, setContenido] = useState('');
  const [items, setItems] = useState<ItemNota[] | null>(null);
  const [color, setColor] = useState<ColorNota | null>(null);
  const [error, setError] = useState<string | null>(null);

  const vacia = !titulo.trim() && !contenido.trim() && !items?.length;
  const limpiar = () => {
    setTitulo('');
    setContenido('');
    setItems(null);
    setColor(null);
    setError(null);
    setAbierto(false);
  };

  async function guardar() {
    if (vacia) return limpiar();
    try {
      await apiPost('/notas-personales', {
        titulo: titulo.trim() || undefined,
        contenido: items ? undefined : contenido.trim() || undefined,
        items: items ?? undefined,
        color: color ?? undefined,
        contactoId,
        propiedadId,
      });
      limpiar();
      onCreada();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la nota.');
    }
  }

  if (!abierto) {
    return (
      <div className={styles.composer}>
        <button type="button" className={styles.composerCerrado} onClick={() => setAbierto(true)}>
          Tomar una nota…
        </button>
      </div>
    );
  }

  return (
    <div className={clsx(styles.composer, claseColor(color))}>
      <input className={styles.campoTitulo} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título" maxLength={200} autoFocus />
      {items ? (
        <EditorLista items={items} onChange={setItems} />
      ) : (
        <textarea className={styles.campoTexto} value={contenido} onChange={(e) => setContenido(e.target.value)} placeholder="Tomar una nota…" rows={3} />
      )}
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.barra}>
        <Paleta valor={color} onChange={setColor} />
        <Button size="sm" variant="ghost" onClick={() => setItems(items ? null : [])}>
          {items ? 'Texto' : 'Lista'}
        </Button>
        <span className={styles.empuja} />
        <Button size="sm" variant="ghost" onClick={limpiar}>
          Descartar
        </Button>
        <Button size="sm" variant="primary" onClick={() => void guardar()}>
          Guardar
        </Button>
      </div>
    </div>
  );
}

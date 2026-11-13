'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ContactoSelector } from '@/features/contacto-selector/ContactoSelector';
import { HistorialVersiones } from '@/features/historial/HistorialVersiones';
import { PropiedadSelector } from '@/features/propiedad-selector/PropiedadSelector';
import { apiDelete, apiPatch, apiPost } from '@/shared/lib/api/client';
import { formatFechaHora } from '@/shared/lib/format';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter } from '@/shared/ui';
import { claseColor, EditorLista, listaATexto, Paleta, textoALista } from './piezas';
import type { ColorNota, ItemNota, NotaPersonal } from './tipos';
import styles from './notas.module.css';

/**
 * Edición completa de una nota personal (2026-11-12, fase 7): texto o
 * lista, color, vínculo con un Contacto o una Propiedad, fijar, archivar,
 * convertir en Tarea, versiones anteriores y eliminar. Los cambios se
 * guardan con "Guardar"; al cambiar el texto queda la versión anterior.
 */
export function NotaEditor({
  nota,
  onCerrar,
  onCambio,
}: {
  nota: NotaPersonal | null;
  onCerrar: () => void;
  onCambio: () => void;
}) {
  const [titulo, setTitulo] = useState('');
  const [contenido, setContenido] = useState('');
  const [items, setItems] = useState<ItemNota[] | null>(null);
  const [color, setColor] = useState<ColorNota | null>(null);
  const [contactoId, setContactoId] = useState('');
  const [propiedadId, setPropiedadId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<React.ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);

  // Se reinicia al abrir otra nota (no al refrescarse la misma tras guardar o convertir: se perderían el aviso y lo que se está editando).
  useEffect(() => {
    if (!nota) return;
    setTitulo(nota.titulo ?? '');
    setContenido(nota.contenido ?? '');
    setItems(nota.items);
    setColor(nota.color);
    setContactoId(nota.contacto?.id ?? '');
    setPropiedadId(nota.propiedad?.id ?? '');
    setAviso(null);
    setError(null);
    setConfirmarBorrado(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a propósito: solo cuando cambia de nota
  }, [nota?.id]);

  if (!nota) return null;
  const esLista = items !== null;
  const notaId = nota.id;

  async function ejecutar(fn: () => Promise<unknown>, cerrar = false) {
    setEnviando(true);
    setError(null);
    try {
      await fn();
      onCambio();
      if (cerrar) onCerrar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar.');
    } finally {
      setEnviando(false);
    }
  }

  const guardar = () =>
    ejecutar(
      () =>
        apiPatch(`/notas-personales/${nota.id}`, {
          titulo: titulo.trim() || null,
          contenido: esLista ? null : contenido.trim() || null,
          items: esLista ? items : null,
          color,
          contactoId: contactoId || null,
          propiedadId: propiedadId || null,
        }),
      true,
    );

  async function convertir(soloPendientes: boolean) {
    const indices = soloPendientes && items ? items.flatMap((item, i) => (item.hecho ? [] : [i])) : undefined;
    setEnviando(true);
    setError(null);
    try {
      const { tareas } = await apiPost<{ tareas: { id: string; titulo: string }[] }>(`/notas-personales/${notaId}/convertir-en-tarea`, {
        indices,
      });
      setAviso(
        <>
          {tareas.length === 1 ? 'Se creó la tarea' : `Se crearon ${tareas.length} tareas`} en tus tareas.{' '}
          <Link href="/productividad/tareas">Ver tareas</Link>
        </>,
      );
      if (indices) setItems((actuales) => actuales?.map((item, i) => (indices.includes(i) ? { ...item, hecho: true } : item)) ?? null);
      onCambio();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo convertir en tarea.');
    } finally {
      setEnviando(false);
    }
  }

  const pendientes = items?.filter((i) => !i.hecho).length ?? 0;

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent title="Nota">
        <DialogBody>
          <div className={styles.editor}>
            <div className={`${styles.cuerpoEditor} ${claseColor(color) ?? ''}`}>
              <input className={styles.campoTitulo} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título" maxLength={200} />
              {esLista ? (
                <EditorLista items={items} onChange={setItems} />
              ) : (
                <textarea
                  className={styles.campoTexto}
                  value={contenido}
                  onChange={(e) => setContenido(e.target.value)}
                  placeholder="Nota"
                  rows={8}
                  maxLength={20000}
                />
              )}
            </div>
            <div className={styles.barra}>
              <Paleta valor={color} onChange={setColor} />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (esLista) {
                    setContenido(listaATexto(items));
                    setItems(null);
                  } else {
                    setItems(textoALista(contenido));
                  }
                }}
              >
                {esLista ? 'Pasar a texto' : 'Pasar a lista'}
              </Button>
            </div>
            <label>
              Contacto (opcional)
              <ContactoSelector value={contactoId} onChange={(id) => setContactoId(id)} permitirAlta={false} />
            </label>
            <label>
              Propiedad (opcional)
              <PropiedadSelector value={propiedadId} onChange={(id) => setPropiedadId(id)} permitirAlta={false} />
            </label>
            <div className={styles.barra}>
              <Button size="sm" variant="secondary" disabled={enviando} onClick={() => void convertir(false)}>
                Convertir en tarea
              </Button>
              {esLista && pendientes > 0 && (
                <Button size="sm" variant="secondary" disabled={enviando} onClick={() => void convertir(true)}>
                  Una tarea por ítem pendiente ({pendientes})
                </Button>
              )}
            </div>
            <p className={styles.meta}>
              Creada {formatFechaHora(nota.createdAt)}
              {nota.editadaAt && (
                <>
                  {' · '}
                  <HistorialVersiones entidadTipo="NOTA_PERSONAL" entidadId={nota.id} url={`/notas-personales/${nota.id}/versiones`} />
                </>
              )}
            </p>
            {aviso && <p className={styles.aviso}>{aviso}</p>}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          {confirmarBorrado ? (
            <>
              <span className={styles.meta}>¿Borrar la nota? No se puede deshacer.</span>
              <Button size="sm" variant="ghost" onClick={() => setConfirmarBorrado(false)}>
                No
              </Button>
              <Button size="sm" variant="danger" disabled={enviando} onClick={() => void ejecutar(() => apiDelete(`/notas-personales/${nota.id}`), true)}>
                Borrar
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="ghost" onClick={() => setConfirmarBorrado(true)}>
                Eliminar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={enviando}
                onClick={() => void ejecutar(() => apiPatch(`/notas-personales/${nota.id}`, { archivada: !nota.archivadaAt }), true)}
              >
                {nota.archivadaAt ? 'Desarchivar' : 'Archivar'}
              </Button>
              <Button variant="primary" disabled={enviando} onClick={() => void guardar()}>
                {enviando ? 'Guardando…' : 'Guardar'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

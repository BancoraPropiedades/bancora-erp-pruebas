'use client';

import { useEffect, useState } from 'react';
import { apiDelete, apiPatch, apiPost } from '@/shared/lib/api/client';
import type { EtiquetaTarea } from '@/shared/lib/api/types';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import { EtiquetaChip, PALETA_ETIQUETAS } from './etiquetas';
import styles from '../productividad.module.css';

/**
 * Catálogo de Etiquetas de Tarea (2026-10-07), solo administrador: crear,
 * cambiar nombre/color/significado y archivar. Archivar la saca de todas las
 * Tareas sin perder el vínculo — crear otra con el mismo nombre la restaura.
 */
export function GestionEtiquetasDialog({
  etiquetas,
  onCambio,
}: {
  etiquetas: EtiquetaTarea[];
  onCambio: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [color, setColor] = useState(PALETA_ETIQUETAS[0]!.color);
  const [descripcion, setDescripcion] = useState('');
  const [archivandoId, setArchivandoId] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** `coloresUsados`: tras guardar, la lista todavía no se recargó y hay que sumar el recién usado. */
  function limpiar(coloresUsados: string[] = etiquetas.map((e) => e.color)) {
    setEditandoId(null);
    setNombre('');
    // La próxima etiqueta arranca con un color de la paleta que todavía no se usa.
    const usados = new Set(coloresUsados.map((c) => c.toLowerCase()));
    setColor((PALETA_ETIQUETAS.find((p) => !usados.has(p.color)) ?? PALETA_ETIQUETAS[0]!).color);
    setDescripcion('');
    setError(null);
  }

  useEffect(() => {
    if (abierto) {
      limpiar();
      setArchivandoId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir
  }, [abierto]);

  function editar(etiqueta: EtiquetaTarea) {
    setEditandoId(etiqueta.id);
    setNombre(etiqueta.nombre);
    setColor(etiqueta.color);
    setDescripcion(etiqueta.descripcion ?? '');
    setArchivandoId(null);
    setError(null);
  }

  const valido = nombre.trim() !== '' && /^#[0-9a-fA-F]{6}$/.test(color);

  async function guardar() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      if (editandoId) {
        await apiPatch(`/etiquetas-tarea/${editandoId}`, {
          nombre: nombre.trim(),
          color,
          descripcion: descripcion.trim() || null,
        });
      } else {
        await apiPost('/etiquetas-tarea', {
          nombre: nombre.trim(),
          color,
          descripcion: descripcion.trim() || undefined,
        });
      }
      onCambio();
      limpiar([...etiquetas.filter((e) => e.id !== editandoId).map((e) => e.color), color]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la etiqueta.');
    } finally {
      setEnviando(false);
    }
  }

  async function archivar(id: string) {
    setError(null);
    try {
      await apiDelete(`/etiquetas-tarea/${id}`);
      if (editandoId === id) limpiar();
      setArchivandoId(null);
      onCambio();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo archivar la etiqueta.');
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Etiquetas</Button>
      </DialogTrigger>
      <DialogContent title="Etiquetas de Tareas">
        <DialogBody>
          <p className={styles.subtitle}>
            Compartidas por todo el equipo: cada color tiene un significado. Cada usuario las usa para
            organizar sus propias Tareas.
          </p>

          {etiquetas.length > 0 && (
            <div className={styles.catalogo} style={{ marginTop: '0.9rem' }}>
              {etiquetas.map((e) => (
                <div key={e.id} className={styles.catalogoFila}>
                  <div>
                    <EtiquetaChip
                      etiqueta={e}
                      sufijo={`${e._count.tareas} ${e._count.tareas === 1 ? 'tarea' : 'tareas'}`}
                    />
                    {e.descripcion && <p className={styles.rowMetaSmall}>{e.descripcion}</p>}
                  </div>
                  <div className={styles.rowActions}>
                    {archivandoId === e.id ? (
                      <>
                        <span className={styles.rowMetaSmall}>¿Quitarla de todas las Tareas?</span>
                        <Button size="sm" variant="ghost" onClick={() => archivar(e.id)}>
                          Sí, archivar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setArchivandoId(null)}>
                          No
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button size="sm" variant="ghost" onClick={() => editar(e)}>
                          Editar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setArchivandoId(e.id)}>
                          Archivar
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className={styles.form} style={{ marginTop: etiquetas.length ? 0 : '0.9rem' }}>
            <strong>{editandoId ? 'Editar etiqueta' : 'Nueva etiqueta'}</strong>
            <label>
              Nombre
              <input
                value={nombre}
                maxLength={40}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Alquileres, Urgente, Trámites"
              />
            </label>
            <div className={styles.form} style={{ gap: '0.35rem' }}>
              <span>Color</span>
              <div className={styles.paleta}>
                {PALETA_ETIQUETAS.map((p) => (
                  <button
                    key={p.color}
                    type="button"
                    className={styles.swatchBoton}
                    style={{ '--etiqueta': p.color } as React.CSSProperties}
                    aria-pressed={color.toLowerCase() === p.color}
                    aria-label={p.nombre}
                    title={p.nombre}
                    onClick={() => setColor(p.color)}
                  />
                ))}
                <label className={styles.colorRow} title="Otro color">
                  <input
                    type="color"
                    value={color}
                    aria-label="Otro color"
                    onChange={(e) => setColor(e.target.value)}
                  />
                </label>
              </div>
            </div>
            <label>
              Qué significa (opcional)
              <input
                value={descripcion}
                maxLength={200}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Ej. Todo lo relacionado con contratos de alquiler"
              />
            </label>
            {nombre.trim() && (
              <div>
                <EtiquetaChip etiqueta={{ nombre: nombre.trim(), color, descripcion: null }} />
              </div>
            )}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          {editandoId ? (
            <Button variant="ghost" onClick={() => limpiar()}>
              Cancelar edición
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setAbierto(false)}>
              Cerrar
            </Button>
          )}
          <Button variant="primary" disabled={!valido || enviando} onClick={guardar}>
            {enviando ? 'Guardando…' : editandoId ? 'Guardar cambios' : 'Crear etiqueta'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiDelete, apiGet, apiPatch, apiPostFormulario } from '@/shared/lib/api/client';
import type { PropiedadImagen } from '@/shared/lib/api/types';
import { achicarFoto, FotoNoSoportadaError, urlFotoPropiedad } from '@/shared/lib/fotos';
import { Badge, Button, Card } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

const MAX_FOTOS = 40;
/** Cuántas se ven en el Resumen sin desplegar. */
const A_LA_VISTA = 6;

/**
 * Galería de fotos de la Propiedad (2026-10-01): subir varias a la vez (se
 * achican en el navegador antes de subir), elegir portada (la primera),
 * reordenar y eliminar. Al cambiar la galería se refresca la ficha para que
 * la portada del listado quede al día. Desde 2026-12-14 vive en el Resumen:
 * muestra las primeras y, al desplegarla, el resto con sus acciones.
 */
export function GaleriaPropiedad({ propiedadId }: { propiedadId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fotos, setFotos] = useState<PropiedadImagen[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState<{ actual: number; total: number } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [desplegada, setDesplegada] = useState(false);

  const cargar = useCallback(() => {
    apiGet<PropiedadImagen[]>(`/propiedades/${propiedadId}/imagenes`)
      .then(setFotos)
      .catch(() => setError('No se pudieron cargar las fotos.'));
  }, [propiedadId]);

  useEffect(cargar, [cargar]);

  async function subir(archivos: FileList | null) {
    if (!archivos || archivos.length === 0) return;
    const lista = Array.from(archivos);
    const lugar = MAX_FOTOS - (fotos?.length ?? 0);
    if (lista.length > lugar) {
      setError(`Se pueden agregar ${lugar} fotos más (máximo ${MAX_FOTOS} por propiedad).`);
      return;
    }
    setError(null);
    const fallidas: string[] = [];
    for (const [i, archivo] of lista.entries()) {
      setSubiendo({ actual: i + 1, total: lista.length });
      try {
        const { blob, ancho, alto, nombre } = await achicarFoto(archivo);
        const formulario = new FormData();
        formulario.append('archivo', blob, nombre);
        formulario.append('ancho', String(ancho));
        formulario.append('alto', String(alto));
        await apiPostFormulario(`/propiedades/${propiedadId}/imagenes`, formulario);
      } catch (err) {
        fallidas.push(err instanceof FotoNoSoportadaError ? err.message : `"${archivo.name}": ${err instanceof Error ? err.message : 'error al subir'}`);
      }
    }
    setSubiendo(null);
    if (inputRef.current) inputRef.current.value = '';
    if (fallidas.length > 0) setError(`No se subieron ${fallidas.length} foto(s). ${fallidas.join(' · ')}`);
    cargar();
    router.refresh();
  }

  async function guardarOrden(ids: string[]) {
    setOcupado(true);
    setError(null);
    try {
      setFotos(await apiPatch<PropiedadImagen[]>(`/propiedades/${propiedadId}/imagenes/orden`, { ids }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el orden.');
    } finally {
      setOcupado(false);
    }
  }

  function mover(indice: number, destino: number) {
    if (!fotos || destino < 0 || destino >= fotos.length) return;
    const ids = fotos.map((f) => f.id);
    const [movida] = ids.splice(indice, 1);
    ids.splice(destino, 0, movida!);
    void guardarOrden(ids);
  }

  async function eliminar(foto: PropiedadImagen) {
    if (!window.confirm(`¿Eliminar "${foto.nombreOriginal}"? No se puede deshacer.`)) return;
    setOcupado(true);
    setError(null);
    try {
      await apiDelete(`/propiedades/${propiedadId}/imagenes/${foto.id}`);
      cargar();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la foto.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Card className={styles.full}>
      <div className={styles.sectionHeader}>
        <span className={styles.rowTitle}>
          {fotos === null ? 'Cargando fotos…' : `${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'}`}
          {desplegada && fotos && fotos.length > 1 ? ' — la primera es la portada' : ''}
        </span>
        <div className={styles.headerAcciones}>
          {fotos && fotos.length > 0 && (
            <Button variant="ghost" aria-expanded={desplegada} onClick={() => setDesplegada((v) => !v)}>
              {desplegada
                ? 'Listo'
                : fotos.length > A_LA_VISTA
                  ? `Ver las ${fotos.length} y ordenar`
                  : 'Ordenar o eliminar'}
            </Button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            multiple
            hidden
            onChange={(e) => void subir(e.target.files)}
          />
          <Button variant="primary" disabled={subiendo !== null || fotos === null} onClick={() => inputRef.current?.click()}>
            {subiendo ? `Subiendo ${subiendo.actual} de ${subiendo.total}…` : 'Subir fotos'}
          </Button>
        </div>
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {fotos && fotos.length === 0 && !subiendo && (
        <p className={styles.empty}>Todavía no hay fotos. Podés elegir varias a la vez; se achican solas antes de subirse.</p>
      )}

      {fotos && fotos.length > 0 && (
        <ul className={styles.galeria}>
          {(desplegada ? fotos : fotos.slice(0, A_LA_VISTA)).map((foto, i) => (
            <li key={foto.id} className={styles.foto}>
              <a href={urlFotoPropiedad(propiedadId, foto.id)} target="_blank" rel="noopener noreferrer" title="Ver en tamaño completo">
                {/* eslint-disable-next-line @next/next/no-img-element -- la API sirve la foto ya optimizada y con sesión */}
                <img src={urlFotoPropiedad(propiedadId, foto.id, 'miniatura')} alt={foto.nombreOriginal} loading="lazy" />
              </a>
              {i === 0 && (
                <span className={styles.portadaBadge}>
                  <Badge variant="success">Portada</Badge>
                </span>
              )}
              {desplegada && (<div className={styles.fotoAcciones}>
                <Button variant="ghost" size="sm" disabled={ocupado || i === 0} onClick={() => mover(i, i - 1)} aria-label="Mover antes">
                  ←
                </Button>
                <Button variant="ghost" size="sm" disabled={ocupado || i === fotos.length - 1} onClick={() => mover(i, i + 1)} aria-label="Mover después">
                  →
                </Button>
                {i > 0 && (
                  <Button variant="ghost" size="sm" disabled={ocupado} onClick={() => mover(i, 0)}>
                    Portada
                  </Button>
                )}
                <Button variant="ghost" size="sm" disabled={ocupado} onClick={() => void eliminar(foto)}>
                  Eliminar
                </Button>
              </div>)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

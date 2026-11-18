'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { API_URL } from '@/shared/lib/api/config';
import { apiDelete, apiGet, apiPostFormulario } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { CategoriaDocumentoPropiedad, DocumentoPropiedad } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { FileTextIcon, XCircleIcon } from '@/shared/lib/icons';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DataTableActions,
  dataTable,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
  EmptyState,
  IconButton,
} from '@/shared/ui';
import styles from './propiedad-detail.module.css';

export const ETIQUETA_CATEGORIA: Record<CategoriaDocumentoPropiedad, string> = {
  ESCRITURA: 'Escritura',
  PLANO: 'Plano',
  CONTRATO: 'Contrato',
  IMPUESTOS_SERVICIOS: 'Impuestos y servicios',
  REGLAMENTO: 'Reglamento',
  TASACION: 'Tasación',
  OTRO: 'Otro',
};

/** Mismo tope y formatos que valida la API (`propiedad-documentos.service.ts`). */
const MAX_BYTES = 15 * 1024 * 1024;
const ACEPTA = '.pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx';

function formatTamano(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Pestaña Documentos (2026-10-10): escrituras, planos, boletas… guardados de
 * forma privada. Todos suben y abren; solo el administrador borra.
 */
export function DocumentosPropiedad({ propiedadId }: { propiedadId: string }) {
  const { roles } = useSession();
  const esAdmin = roles.includes('administrador');
  const inputRef = useRef<HTMLInputElement>(null);
  const [documentos, setDocumentos] = useState<DocumentoPropiedad[] | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [categoria, setCategoria] = useState<CategoriaDocumentoPropiedad>('OTRO');
  const [descripcion, setDescripcion] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(() => {
    return apiGet<DocumentoPropiedad[]>(`/propiedades/${propiedadId}/documentos`)
      .then(setDocumentos)
      .catch(() => setDocumentos([]));
  }, [propiedadId]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  async function subir() {
    if (!archivo) return;
    if (archivo.size > MAX_BYTES) return setError('El archivo supera los 15 MB.');
    setSubiendo(true);
    setError(null);
    try {
      const formulario = new FormData();
      formulario.append('archivo', archivo);
      formulario.append('categoria', categoria);
      if (descripcion.trim()) formulario.append('descripcion', descripcion.trim());
      await apiPostFormulario(`/propiedades/${propiedadId}/documentos`, formulario);
      setArchivo(null);
      setDescripcion('');
      setCategoria('OTRO');
      if (inputRef.current) inputRef.current.value = '';
      await recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir el documento.');
    } finally {
      setSubiendo(false);
    }
  }

  // Abrir es una navegación (pestaña nueva) que no pasa por el renovado de
  // sesión de `apiGet`: se renueva antes por si el access token venció.
  async function abrir(id: string) {
    const ventana = window.open('', '_blank');
    await apiGet(`/propiedades/${propiedadId}/documentos`).catch(() => null);
    const url = `${API_URL}/propiedades/${propiedadId}/documentos/${id}/archivo`;
    if (ventana) ventana.location.href = url;
    else window.location.href = url;
  }

  return (
    <div className={styles.bitacora}>
      <Card>
        <div className={styles.subidaDocumento}>
          <label className={styles.campoNota}>
            Archivo (PDF, imagen, Word o Excel — hasta 15 MB)
            <input
              ref={inputRef}
              type="file"
              accept={ACEPTA}
              onChange={(e) => {
                setError(null);
                setArchivo(e.target.files?.[0] ?? null);
              }}
            />
          </label>
          <label className={styles.campoNota}>
            Tipo de documento
            <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaDocumentoPropiedad)}>
              {(Object.keys(ETIQUETA_CATEGORIA) as CategoriaDocumentoPropiedad[]).map((c) => (
                <option key={c} value={c}>
                  {ETIQUETA_CATEGORIA[c]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.campoNota}>
            Descripción (opcional)
            <input
              value={descripcion}
              maxLength={300}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej. Escritura original, copia certificada"
            />
          </label>
        </div>
        <div className={styles.bitacoraAcciones}>
          <span className={styles.ayudaNota}>Los documentos son privados: solo los ve el equipo con sesión iniciada.</span>
          <Button variant="primary" size="sm" disabled={!archivo || subiendo} onClick={subir}>
            {subiendo ? 'Subiendo…' : 'Subir documento'}
          </Button>
        </div>
        {error && <p className={styles.errorNota}>{error}</p>}
      </Card>

      {documentos === null ? null : documentos.length === 0 ? (
        <EmptyState icon={FileTextIcon} title="Sin documentos" description="Todavía no se subió ningún documento de esta propiedad." />
      ) : (
        <DataTable minWidth={720} aria-label="Documentos de la propiedad">
          <colgroup>
            <col />
            <col style={{ width: '11rem' }} />
            <col style={{ width: '13rem' }} />
            <col style={{ width: '6rem' }} />
            <col style={{ width: '9rem' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Documento</th>
              <th>Tipo</th>
              <th>Subido</th>
              <th className={dataTable.numerico}>Tamaño</th>
              <th className={dataTable.columnaAcciones}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {documentos.map((d) => (
              <tr key={d.id}>
                <td>
                  <span className={styles.rowTitle}>{d.nombreOriginal}</span>
                  {d.descripcion && <span className={dataTable.secundario}>{d.descripcion}</span>}
                </td>
                <td>
                  <Badge variant="neutral">{ETIQUETA_CATEGORIA[d.categoria]}</Badge>
                </td>
                <td>
                  {d.subidoPor.nombreCompleto}
                  <span className={dataTable.secundario}>{formatFechaHora(d.createdAt)}</span>
                </td>
                <td className={dataTable.numerico}>{formatTamano(d.tamanoBytes)}</td>
                <td>
                  <DataTableActions>
                    <Button size="sm" variant="ghost" onClick={() => void abrir(d.id)}>
                      Abrir
                    </Button>
                    {esAdmin && <EliminarDocumento documento={d} propiedadId={propiedadId} onEliminado={recargar} />}
                  </DataTableActions>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

function EliminarDocumento({
  documento,
  propiedadId,
  onEliminado,
}: {
  documento: DocumentoPropiedad;
  propiedadId: string;
  onEliminado: () => Promise<void> | void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function eliminar() {
    setEnviando(true);
    setError(null);
    try {
      await apiDelete(`/propiedades/${propiedadId}/documentos/${documento.id}`);
      setAbierto(false);
      await onEliminado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <IconButton size="sm" tone="danger" label="Eliminar documento">
          <XCircleIcon />
        </IconButton>
      </DialogTrigger>
      <DialogContent title="Eliminar documento" size="sm">
        <DialogBody>
          <p>
            ¿Eliminar <strong>{documento.nombreOriginal}</strong>? El archivo se borra del almacenamiento y no se puede
            recuperar desde Bancora.
          </p>
          {error && <p className={styles.errorNota}>{error}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Volver
          </Button>
          <Button variant="danger" disabled={enviando} onClick={eliminar}>
            {enviando ? 'Eliminando…' : 'Eliminar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { HistorialVersiones } from '@/features/historial/HistorialVersiones';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { NotaPropiedad } from '@/shared/lib/api/types';
import { estadoPropiedad } from '@/shared/lib/estado-propiedad';
import { formatFechaHora } from '@/shared/lib/format';
import { Badge, Button, Card } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/**
 * Bitácora de la Propiedad (pestaña Historial, 2026-10-10): notas manuales y
 * cambios de estado con su motivo, de la más nueva a la más vieja. No se
 * borran. Desde 2026-11-12 (fase 5 del plan de mejoras) cada uno corrige sus
 * notas manuales y la versión anterior queda a la vista; los cambios de
 * estado no se editan.
 */
export function BitacoraPropiedad({ propiedadId }: { propiedadId: string }) {
  const [notas, setNotas] = useState<NotaPropiedad[] | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { usuario } = useSession();
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState('');

  async function guardarEdicion(notaId: string) {
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/propiedades/${propiedadId}/notas/${notaId}`, { texto: textoEdicion.trim() });
      setEditandoId(null);
      recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la corrección.');
    } finally {
      setEnviando(false);
    }
  }

  const recargar = useCallback(() => {
    apiGet<NotaPropiedad[]>(`/propiedades/${propiedadId}/notas`)
      .then(setNotas)
      .catch(() => setNotas([]));
  }, [propiedadId]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  async function agregar() {
    if (!texto.trim()) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost(`/propiedades/${propiedadId}/notas`, { texto: texto.trim() });
      setTexto('');
      recargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la nota.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={styles.bitacora}>
      <Card>
        <label className={styles.campoNota}>
          Nueva nota
          <textarea
            rows={3}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void agregar();
            }}
            placeholder="Ej. Llamó el propietario: acepta bajar el precio a USD 120.000"
            maxLength={2000}
          />
        </label>
        <div className={styles.bitacoraAcciones}>
          <span className={styles.ayudaNota}>Cada uno puede corregir sus notas; la versión anterior queda guardada. Ctrl+Enter para guardar.</span>
          <Button variant="primary" size="sm" disabled={!texto.trim() || enviando} onClick={agregar}>
            {enviando ? 'Guardando…' : 'Agregar nota'}
          </Button>
        </div>
        {error && <p className={styles.errorNota}>{error}</p>}
      </Card>

      {notas === null ? null : notas.length === 0 ? (
        <p className={styles.empty}>Todavía no hay notas ni cambios de estado en esta propiedad.</p>
      ) : (
        <ol className={styles.lineaTiempo}>
          {notas.map((n) => {
            const esCambio = n.tipo === 'CAMBIO_ESTADO';
            return (
              <li key={n.id} className={styles.entrada} data-tipo={esCambio ? 'estado' : 'nota'}>
                <span className={styles.punto} aria-hidden />
                <div className={styles.entradaCuerpo}>
                  {esCambio && n.estadoAnterior && n.estadoNuevo && (
                    <p className={styles.transicion}>
                      <span className={styles.entradaTipo}>Cambio de estado</span>
                      <Badge variant={estadoPropiedad(n.estadoAnterior).variante}>
                        {estadoPropiedad(n.estadoAnterior).etiqueta}
                      </Badge>
                      <span aria-hidden>→</span>
                      <Badge variant={estadoPropiedad(n.estadoNuevo).variante}>
                        {estadoPropiedad(n.estadoNuevo).etiqueta}
                      </Badge>
                    </p>
                  )}
                  {editandoId === n.id ? (
                    <div className={styles.edicionNota}>
                      <textarea rows={3} maxLength={2000} value={textoEdicion} onChange={(e) => setTextoEdicion(e.target.value)} autoFocus />
                      <div className={styles.bitacoraAcciones}>
                        <Button variant="ghost" size="sm" onClick={() => setEditandoId(null)} disabled={enviando}>
                          Cancelar
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!textoEdicion.trim() || textoEdicion.trim() === n.texto || enviando}
                          onClick={() => guardarEdicion(n.id)}
                        >
                          Guardar corrección
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className={styles.entradaTexto}>{n.texto}</p>
                  )}
                  <p className={styles.entradaMeta}>
                    {n.autor.nombreCompleto} · {formatFechaHora(n.createdAt)}
                    {n.editadaAt && (
                      <>
                        {' · '}
                        <HistorialVersiones entidadTipo="PROPIEDAD_NOTA" entidadId={n.id} />
                      </>
                    )}
                    {!esCambio && n.autor.id === usuario?.id && editandoId !== n.id && (
                      <>
                        {' · '}
                        <button
                          type="button"
                          className={styles.enlaceEditar}
                          onClick={() => {
                            setEditandoId(n.id);
                            setTextoEdicion(n.texto);
                          }}
                        >
                          Corregir
                        </button>
                      </>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

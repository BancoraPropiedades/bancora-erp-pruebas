'use client';

import { useCallback, useEffect, useState } from 'react';
import { HistorialVersiones } from '@/features/historial/HistorialVersiones';
import { PropiedadSelector } from '@/features/propiedad-selector/PropiedadSelector';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Consulta, Interaccion, TipoInteraccion } from '@/shared/lib/api/types';
import { resumenBusqueda } from '@/shared/lib/consultas';
import { formatFechaHora } from '@/shared/lib/format';
import { PencilIcon, PlusIcon } from '@/shared/lib/icons';
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
  IconButton,
} from '@/shared/ui';
import styles from './interacciones.module.css';

export const ETIQUETA_INTERACCION: Record<TipoInteraccion, string> = {
  LLAMADA: 'Llamada',
  WHATSAPP: 'WhatsApp',
  CORREO: 'Correo',
  VISITA: 'Visita',
  REUNION: 'Reunión',
  OTRO: 'Otro',
};

/** Lo dispara quien guarda una interacción por fuera de este componente (el seguimiento de la consulta). */
export const EVENTO_INTERACCION_GUARDADA = 'bancora:interaccion-guardada';

/** `YYYY-MM-DDTHH:mm` local para un `<input type="datetime-local">`. */
function aLocal(fecha: Date): string {
  const d = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

/**
 * Historial de interacciones de un Contacto (2026-11-12, punto 1d / 4.1 del
 * plan de mejoras): registro rápido de llamadas, WhatsApp, visitas… con un
 * resumen. Desde la ficha del Contacto (todas) o la de una Consulta (las de
 * esa consulta, que queda elegida). Cada uno edita las suyas; la versión anterior
 * queda a la vista.
 */
export function InteraccionesContacto({
  contactoId,
  consultas = [],
  consultaFija,
  titulo = 'Interacciones',
  sinAlta = false,
}: {
  contactoId: string;
  /** Consultas del Contacto, para atar la interacción a una. */
  consultas?: Consulta[];
  /** Desde la ficha de una Consulta: solo las de esa consulta, y las nuevas quedan atadas a ella. */
  consultaFija?: string;
  titulo?: string;
  /** Sin el botón "Registrar interacción" (la ficha de la consulta tiene su propio formulario). */
  sinAlta?: boolean;
}) {
  const { usuario } = useSession();
  const [interacciones, setInteracciones] = useState<Interaccion[] | null>(null);

  const recargar = useCallback(() => {
    apiGet<Interaccion[]>(
      consultaFija
        ? `/interacciones?consultaId=${consultaFija}`
        : `/interacciones?contactoId=${contactoId}`,
    )
      .then(setInteracciones)
      .catch(() => setInteracciones([]));
  }, [contactoId, consultaFija]);

  useEffect(() => {
    recargar();
    window.addEventListener(EVENTO_INTERACCION_GUARDADA, recargar);
    return () => window.removeEventListener(EVENTO_INTERACCION_GUARDADA, recargar);
  }, [recargar]);

  return (
    <div>
      <div className={styles.encabezado}>
        <h2>
          {titulo} ({interacciones?.length ?? 0})
        </h2>
        {!sinAlta && (
          <InteraccionDialog
            contactoId={contactoId}
            consultas={consultas}
            consultaFija={consultaFija}
            onGuardada={recargar}
          />
        )}
      </div>
      {interacciones === null ? null : interacciones.length === 0 ? (
        <p className={styles.vacio}>Todavía no se registró ninguna llamada, mensaje o visita.</p>
      ) : (
        <ol className={styles.lineaTiempo}>
          {interacciones.map((i) => (
            <li key={i.id} className={styles.entrada}>
              <div className={styles.cabecera}>
                <Badge variant="neutral">{ETIQUETA_INTERACCION[i.tipo]}</Badge>
                <span className={styles.fecha}>{formatFechaHora(i.fecha)}</span>
                {i.autor.id === usuario?.id && (
                  <InteraccionDialog
                    contactoId={contactoId}
                    consultas={consultas}
                    consultaFija={consultaFija}
                    interaccion={i}
                    onGuardada={recargar}
                  />
                )}
              </div>
              <p className={styles.resumen}>{i.resumen}</p>
              <p className={styles.meta}>
                {i.autor.nombreCompleto}
                {i.propiedad && ` · ${i.propiedad.direccionCalle} ${i.propiedad.direccionAltura}`}
                {!consultaFija &&
                  i.consulta &&
                  ` · Consulta: ${i.consulta.operacionBuscada?.etiqueta ?? i.consulta.observaciones?.slice(0, 40) ?? i.consulta.estado.etiqueta}`}
                {i.editadaAt && (
                  <>
                    {' · '}
                    <HistorialVersiones
                      entidadTipo="INTERACCION"
                      entidadId={i.id}
                      formatear={(campo, valor) =>
                        campo === 'tipo'
                          ? (ETIQUETA_INTERACCION[valor as TipoInteraccion] ?? valor)
                          : campo === 'fecha'
                            ? formatFechaHora(valor)
                            : valor
                      }
                    />
                  </>
                )}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function InteraccionDialog({
  contactoId,
  consultas,
  consultaFija,
  interaccion,
  onGuardada,
}: {
  contactoId: string;
  consultas: Consulta[];
  consultaFija?: string;
  interaccion?: Interaccion;
  onGuardada: () => void;
}) {
  const editando = Boolean(interaccion);
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoInteraccion>('LLAMADA');
  const [fecha, setFecha] = useState('');
  const [resumen, setResumen] = useState('');
  const [consultaId, setConsultaId] = useState('');
  const [propiedadId, setPropiedadId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    setError(null);
    if (interaccion) {
      setTipo(interaccion.tipo);
      setFecha(aLocal(new Date(interaccion.fecha)));
      setResumen(interaccion.resumen);
    } else {
      setTipo('LLAMADA');
      setFecha(aLocal(new Date()));
      setResumen('');
      setConsultaId(consultaFija ?? '');
      setPropiedadId('');
    }
  }, [abierto, interaccion, consultaFija]);

  async function guardar() {
    setEnviando(true);
    setError(null);
    try {
      const fechaIso = new Date(fecha).toISOString();
      if (interaccion) {
        await apiPatch(`/interacciones/${interaccion.id}`, { tipo, fecha: fechaIso, resumen });
      } else {
        await apiPost('/interacciones', {
          contactoId,
          tipo,
          fecha: fechaIso,
          resumen,
          consultaId: consultaId || undefined,
          propiedadId: propiedadId || undefined,
        });
      }
      setAbierto(false);
      onGuardada();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la interacción.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        {editando ? (
          <IconButton size="sm" label="Editar interacción">
            <PencilIcon />
          </IconButton>
        ) : (
          <Button variant="secondary">
            <PlusIcon />
            Registrar interacción
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title={editando ? 'Editar interacción' : 'Registrar interacción'}>
        <DialogBody>
          <div className={styles.form}>
            <div className={styles.tipos} role="group" aria-label="Tipo">
              {(Object.keys(ETIQUETA_INTERACCION) as TipoInteraccion[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={t === tipo ? styles.tipoActivo : undefined}
                  aria-pressed={t === tipo}
                  onClick={() => setTipo(t)}
                >
                  {ETIQUETA_INTERACCION[t]}
                </button>
              ))}
            </div>
            <label>
              Cuándo
              <input
                type="datetime-local"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </label>
            <label>
              Resumen
              <textarea
                rows={4}
                maxLength={5000}
                value={resumen}
                onChange={(e) => setResumen(e.target.value)}
                placeholder="Qué se habló, qué quedó pendiente…"
                autoFocus
              />
            </label>
            {!editando && !consultaFija && consultas.length > 0 && (
              <label>
                Consulta (opcional)
                <select value={consultaId} onChange={(e) => setConsultaId(e.target.value)}>
                  <option value="">Ninguna en particular</option>
                  {consultas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.estado.etiqueta} ·{' '}
                      {resumenBusqueda(c) || c.observaciones?.slice(0, 50) || 'Consulta'}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!editando && (
              <label>
                Propiedad (opcional)
                <PropiedadSelector
                  value={propiedadId}
                  onChange={(id) => setPropiedadId(id)}
                  permitirAlta={false}
                />
              </label>
            )}
            {editando && (
              <p className={styles.ayuda}>
                La versión anterior queda guardada y cualquiera del equipo la puede ver.
              </p>
            )}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!resumen.trim() || !fecha || enviando}
            onClick={guardar}
          >
            {enviando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Registrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

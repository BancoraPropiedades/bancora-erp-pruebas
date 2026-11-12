'use client';

import { useCallback, useEffect, useState } from 'react';
import { HistorialVersiones } from '@/features/historial/HistorialVersiones';
import { PropiedadSelector } from '@/features/propiedad-selector/PropiedadSelector';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Interaccion, Lead, TipoInteraccion } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { PencilIcon, PlusIcon } from '@/shared/lib/icons';
import { Badge, Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger, IconButton } from '@/shared/ui';
import styles from './interacciones.module.css';

export const ETIQUETA_INTERACCION: Record<TipoInteraccion, string> = {
  LLAMADA: 'Llamada',
  WHATSAPP: 'WhatsApp',
  CORREO: 'Correo',
  VISITA: 'Visita',
  REUNION: 'Reunión',
  OTRO: 'Otro',
};

/** `YYYY-MM-DDTHH:mm` local para un `<input type="datetime-local">`. */
function aLocal(fecha: Date): string {
  const d = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}

/**
 * Historial de interacciones de un Contacto (2026-11-12, punto 1d / 4.1 del
 * plan de mejoras): registro rápido de llamadas, WhatsApp, visitas… con un
 * resumen. Desde la ficha del Contacto (todas) o la de un Lead (las de ese
 * Lead, que queda elegido). Cada uno edita las suyas; la versión anterior
 * queda a la vista.
 */
export function InteraccionesContacto({
  contactoId,
  leads = [],
  leadFijo,
}: {
  contactoId: string;
  /** Leads del Contacto, para atar la interacción a uno. */
  leads?: Lead[];
  /** Desde la ficha de un Lead: solo las de ese Lead, y las nuevas quedan atadas a él. */
  leadFijo?: string;
}) {
  const { usuario } = useSession();
  const [interacciones, setInteracciones] = useState<Interaccion[] | null>(null);

  const recargar = useCallback(() => {
    apiGet<Interaccion[]>(leadFijo ? `/interacciones?leadId=${leadFijo}` : `/interacciones?contactoId=${contactoId}`)
      .then(setInteracciones)
      .catch(() => setInteracciones([]));
  }, [contactoId, leadFijo]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return (
    <div>
      <div className={styles.encabezado}>
        <h2>Interacciones ({interacciones?.length ?? 0})</h2>
        <InteraccionDialog contactoId={contactoId} leads={leads} leadFijo={leadFijo} onGuardada={recargar} />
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
                  <InteraccionDialog contactoId={contactoId} leads={leads} leadFijo={leadFijo} interaccion={i} onGuardada={recargar} />
                )}
              </div>
              <p className={styles.resumen}>{i.resumen}</p>
              <p className={styles.meta}>
                {i.autor.nombreCompleto}
                {i.propiedad && ` · ${i.propiedad.direccionCalle} ${i.propiedad.direccionAltura}`}
                {!leadFijo && i.lead && ` · Lead: ${i.lead.descripcion?.slice(0, 40) ?? i.lead.estado.etiqueta}`}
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
  leads,
  leadFijo,
  interaccion,
  onGuardada,
}: {
  contactoId: string;
  leads: Lead[];
  leadFijo?: string;
  interaccion?: Interaccion;
  onGuardada: () => void;
}) {
  const editando = Boolean(interaccion);
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoInteraccion>('LLAMADA');
  const [fecha, setFecha] = useState('');
  const [resumen, setResumen] = useState('');
  const [leadId, setLeadId] = useState('');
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
      setLeadId(leadFijo ?? '');
      setPropiedadId('');
    }
  }, [abierto, interaccion, leadFijo]);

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
          leadId: leadId || undefined,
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
              <input type="datetime-local" value={fecha} onChange={(e) => setFecha(e.target.value)} />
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
            {!editando && !leadFijo && leads.length > 0 && (
              <label>
                Lead (opcional)
                <select value={leadId} onChange={(e) => setLeadId(e.target.value)}>
                  <option value="">Sin Lead</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.estado.etiqueta} · {l.descripcion?.slice(0, 50) ?? l.origen.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!editando && (
              <label>
                Propiedad (opcional)
                <PropiedadSelector value={propiedadId} onChange={(id) => setPropiedadId(id)} permitirAlta={false} />
              </label>
            )}
            {editando && <p className={styles.ayuda}>La versión anterior queda guardada y cualquiera del equipo la puede ver.</p>}
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!resumen.trim() || !fecha || enviando} onClick={guardar}>
            {enviando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Registrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

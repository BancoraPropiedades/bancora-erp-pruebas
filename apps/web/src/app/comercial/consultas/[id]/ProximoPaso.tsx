'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import type { EstadoGoogleCalendar, EventoAgenda, Tarea } from '@/shared/lib/api/types';
import { hoyISOArgentina } from '@/shared/lib/format';
import { Button } from '@/shared/ui';
import { EVENTO_PROXIMO_PASO } from './NuevoSeguimiento';
import styles from './ficha.module.css';

type Paso =
  | { clase: 'evento'; cuando: string; conHora: true; evento: EventoAgenda }
  | { clase: 'tarea'; cuando: string; conHora: false; tarea: Tarea };

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Partes de la fecha en hora argentina (UTC-3). */
function partes(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  return {
    dow: DIAS[d.getUTCDay()],
    dia: `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`,
    hora: d.toISOString().slice(11, 16),
    fecha: d.toISOString().slice(0, 10),
  };
}

/**
 * Próximo paso de la consulta (rediseño 2026-12, pantalla 9): lo primero
 * que hay agendado con esta persona — un evento de la agenda o una tarea
 * pendiente. Se marca hecho o se reprograma desde acá.
 */
export function ProximoPaso({ contactoId }: { contactoId: string }) {
  const [paso, setPaso] = useState<Paso | null | undefined>(undefined);
  const [google, setGoogle] = useState(false);
  const [reprogramando, setReprogramando] = useState(false);
  const [nuevoDia, setNuevoDia] = useState('');
  const [nuevaHora, setNuevaHora] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    const desde = new Date(`${hoyISOArgentina()}T00:00:00-03:00`).toISOString();
    Promise.all([
      apiGet<EventoAgenda[]>(`/eventos-agenda?contactoId=${contactoId}&desde=${encodeURIComponent(desde)}`).catch(
        () => [] as EventoAgenda[],
      ),
      apiGet<Tarea[]>(`/tareas?contactoId=${contactoId}&estado=PENDIENTE`).catch(() => [] as Tarea[]),
    ]).then(([eventos, tareas]) => {
      const candidatos: Paso[] = [
        ...eventos
          .filter((e) => e.estado === 'CONFIRMADO' || e.estado === 'TENTATIVO')
          .map((e) => ({ clase: 'evento' as const, cuando: e.fechaHora, conHora: true as const, evento: e })),
        ...tareas
          .filter((t) => t.fechaVencimiento && !t.archivadaAt)
          .map((t) => ({
            clase: 'tarea' as const,
            cuando: `${t.fechaVencimiento!.slice(0, 10)}T12:00:00-03:00`,
            conHora: false as const,
            tarea: t,
          })),
      ].sort((a, b) => new Date(a.cuando).getTime() - new Date(b.cuando).getTime());
      setPaso(candidatos[0] ?? null);
    });
  }, [contactoId]);

  useEffect(() => {
    cargar();
    window.addEventListener(EVENTO_PROXIMO_PASO, cargar);
    return () => window.removeEventListener(EVENTO_PROXIMO_PASO, cargar);
  }, [cargar]);

  useEffect(() => {
    apiGet<EstadoGoogleCalendar>('/integraciones/google-calendar/estado')
      .then((e) => setGoogle(e.conectado))
      .catch(() => setGoogle(false));
  }, []);

  async function hacer(accion: () => Promise<unknown>) {
    setEnviando(true);
    setError(null);
    try {
      await accion();
      setReprogramando(false);
      cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  function abrirReprogramar() {
    if (!paso) return;
    const p = partes(paso.cuando);
    setNuevoDia(p.fecha);
    setNuevaHora(paso.conHora ? p.hora : '');
    setReprogramando(true);
  }

  const marcarHecho = () =>
    paso &&
    hacer(() =>
      paso.clase === 'evento'
        ? apiPatch(`/eventos-agenda/${paso.evento.id}/estado`, { estado: 'REALIZADO' })
        : apiPatch(`/tareas/${paso.tarea.id}/estado`, { estado: 'COMPLETADA' }),
    );

  const guardarReprogramacion = () =>
    paso &&
    nuevoDia &&
    hacer(() =>
      paso.clase === 'evento'
        ? apiPost(`/eventos-agenda/${paso.evento.id}/reprogramar`, {
            nuevaFechaHora: new Date(`${nuevoDia}T${nuevaHora || '09:00'}:00-03:00`).toISOString(),
          })
        : apiPatch(`/tareas/${paso.tarea.id}`, { fechaVencimiento: nuevoDia }),
    );

  if (paso === undefined)
    return (
      <section className={styles.tarjeta}>
        <h2 className={styles.tituloSeccion}>Próximo paso</h2>
        <p className={styles.ayuda}>Cargando…</p>
      </section>
    );

  if (paso === null)
    return (
      <section className={`${styles.tarjeta} ${styles.sinPaso}`}>
        <h2 className={styles.tituloSeccion}>Próximo paso</h2>
        <p>Esta consulta no tiene próximo paso. Contá qué sigue en “Nuevo seguimiento” para no perderla.</p>
      </section>
    );

  const p = partes(paso.cuando);
  const vencida = !paso.conHora && p.fecha < hoyISOArgentina();
  const titulo = paso.clase === 'evento' ? paso.evento.titulo : paso.tarea.titulo;
  const tipo = paso.clase === 'evento' ? paso.evento.tipoEvento.etiqueta : 'Tarea';

  return (
    <section className={styles.tarjeta}>
      <h2 className={styles.tituloSeccion}>Próximo paso</h2>
      <div className={styles.paso}>
        <div className={styles.pasoFecha}>
          <span>{p.dow}</span>
          <b>{p.dia}</b>
        </div>
        <div>
          <p className={vencida ? styles.vencida : styles.pasoMeta}>
            {paso.conHora ? `${p.hora} · ${tipo}` : vencida ? `${tipo} · vencida` : `${tipo} · sin hora`}
          </p>
          <p className={styles.pasoTitulo}>{titulo}</p>
          <p className={styles.ayuda}>
            {paso.clase === 'evento'
              ? google
                ? '✓ En la agenda del sistema y en tu Google Calendar'
                : '✓ En la agenda del sistema'
              : '✓ En las tareas del sistema'}
          </p>
        </div>
      </div>

      {reprogramando ? (
        <div className={styles.filaCampos}>
          <label className={styles.campo}>
            <span className={styles.rotulo}>Día</span>
            <input type="date" value={nuevoDia} onChange={(e) => setNuevoDia(e.target.value)} />
          </label>
          {paso.conHora && (
            <label className={styles.campo}>
              <span className={styles.rotulo}>Hora</span>
              <input type="time" value={nuevaHora} onChange={(e) => setNuevaHora(e.target.value)} />
            </label>
          )}
        </div>
      ) : null}
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.acciones}>
        {reprogramando ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => setReprogramando(false)}>
              Cancelar
            </Button>
            <Button variant="primary" size="sm" onClick={guardarReprogramacion} disabled={!nuevoDia || enviando}>
              Guardar fecha
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" size="sm" onClick={abrirReprogramar} disabled={enviando}>
              Reprogramar
            </Button>
            <Button variant="primary" size="sm" onClick={marcarHecho} disabled={enviando}>
              Hecho
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

'use client';

import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { Grabadora, MAX_SEGUNDOS } from '@/features/asistente-voz/grabacion';
import { EVENTO_INTERACCION_GUARDADA } from '@/features/interacciones/InteraccionesContacto';
import { apiPost, apiPostFormulario } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Consulta, TipoInteraccion } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { Button } from '@/shared/ui';
import styles from './ficha.module.css';

/** Lo escucha "Próximo paso" para recargarse. */
export const EVENTO_PROXIMO_PASO = 'bancora:proximo-paso';

const TIPOS_PASO: { tipo: TipoInteraccion; etiqueta: string }[] = [
  { tipo: 'LLAMADA', etiqueta: 'Llamada' },
  { tipo: 'WHATSAPP', etiqueta: 'WhatsApp' },
  { tipo: 'VISITA', etiqueta: 'Visita' },
  { tipo: 'REUNION', etiqueta: 'Reunión' },
  { tipo: 'OTRO', etiqueta: 'Otro' },
];

/** Tipo del próximo paso → catálogo `tipo_evento_agenda`. */
const TIPOS_SIGUE = [
  { codigo: 'llamado', etiqueta: 'Llamada' },
  { codigo: 'visita', etiqueta: 'Visita' },
  { codigo: 'reunion', etiqueta: 'Reunión' },
] as const;
type TipoSigue = (typeof TIPOS_SIGUE)[number]['codigo'];

type AccionAsistente =
  | { tipo: 'nota' }
  | { tipo: 'recordatorio'; titulo: string; recordatorioAt: string }
  | { tipo: 'tarea'; titulo: string; fechaVencimiento: string | null };
interface Interpretacion {
  transcripcion: string;
  acciones: AccionAsistente[];
}

/** ISO → día y hora en Argentina (UTC-3, sin horario de verano). */
function diaYHoraArgentina(iso: string): { dia: string; hora: string } {
  const local = new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString();
  return { dia: local.slice(0, 10), hora: local.slice(11, 16) };
}

/**
 * Nuevo seguimiento de una consulta (rediseño 2026-12, pantalla 9): qué
 * pasó y qué sigue, dictado o escrito. Lo que pasó queda en el historial
 * (una interacción de la consulta); lo que sigue, en la agenda — con hora,
 * como evento (que se pasa a Google Calendar si quien la sigue lo
 * conectó); sin hora, como tarea para ese día.
 */
export function NuevoSeguimiento({ consulta }: { consulta: Consulta }) {
  const { usuario } = useSession();
  const nombre = consulta.contacto?.nombreCompleto ?? 'el contacto';

  const [tipo, setTipo] = useState<TipoInteraccion>('LLAMADA');
  const [quePaso, setQuePaso] = useState('');
  const [queSigue, setQueSigue] = useState('');
  const [dia, setDia] = useState('');
  const [hora, setHora] = useState('');
  const [tipoSigue, setTipoSigue] = useState<TipoSigue>('llamado');
  const [agendar, setAgendar] = useState(true);

  const [grabando, setGrabando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [procesando, setProcesando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const grabadora = useRef<Grabadora | null>(null);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);
  const [puedeGrabar, setPuedeGrabar] = useState(false);

  useEffect(() => {
    setPuedeGrabar(Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined');
    return () => {
      grabadora.current?.cancelar();
      if (reloj.current) clearInterval(reloj.current);
    };
  }, []);

  useEffect(() => {
    if (grabando && segundos >= MAX_SEGUNDOS) void terminarGrabacion();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- terminarGrabacion lee refs; solo importa el tiempo
  }, [segundos, grabando]);

  /** Lo que propuso la IA: el texto ordenado va a "qué pasó"; la primera tarea o recordatorio, a "qué sigue". */
  function aplicar(r: Interpretacion, reemplazarTexto: boolean) {
    if (reemplazarTexto && r.transcripcion.trim())
      setQuePaso((t) => (t.trim() ? `${t.trim()}\n${r.transcripcion.trim()}` : r.transcripcion.trim()));
    const paso = r.acciones.find(
      (a): a is Exclude<AccionAsistente, { tipo: 'nota' }> => a.tipo !== 'nota',
    );
    if (!paso) return;
    setQueSigue(paso.titulo);
    if (paso.tipo === 'recordatorio') {
      const { dia: d, hora: h } = diaYHoraArgentina(paso.recordatorioAt);
      setDia(d);
      setHora(h);
    } else if (paso.fechaVencimiento) {
      setDia(paso.fechaVencimiento.slice(0, 10));
    }
  }

  async function empezarGrabacion() {
    setError(null);
    try {
      grabadora.current = new Grabadora();
      await grabadora.current.empezar();
      setGrabando(true);
      setSegundos(0);
      reloj.current = setInterval(() => setSegundos((s) => s + 1), 1000);
    } catch {
      setError('No se pudo usar el micrófono. Revisá que el navegador tenga permiso.');
    }
  }

  async function terminarGrabacion() {
    if (reloj.current) clearInterval(reloj.current);
    reloj.current = null;
    setGrabando(false);
    const g = grabadora.current;
    grabadora.current = null;
    if (!g) return;
    setProcesando(true);
    try {
      const formulario = new FormData();
      formulario.append('audio', await g.terminar(), 'seguimiento.wav');
      aplicar(await apiPostFormulario<Interpretacion>('/asistente/interpretar', formulario), true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo pasar el audio a texto.');
    } finally {
      setProcesando(false);
    }
  }

  async function ordenarTexto() {
    if (!quePaso.trim()) return;
    setProcesando(true);
    setError(null);
    try {
      const formulario = new FormData();
      formulario.append('texto', quePaso.trim());
      aplicar(await apiPostFormulario<Interpretacion>('/asistente/interpretar', formulario), false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo ordenar el texto.');
    } finally {
      setProcesando(false);
    }
  }

  function descartar() {
    setQuePaso('');
    setQueSigue('');
    setDia('');
    setHora('');
    setError(null);
  }

  const agendaPaso = agendar && queSigue.trim() && dia;
  const faltaDia = agendar && queSigue.trim() && !dia;
  const puedeGuardar = (quePaso.trim() || agendaPaso) && !faltaDia && !enviando && !procesando;

  async function guardar() {
    if (!puedeGuardar) return;
    setEnviando(true);
    setError(null);
    const sigue = queSigue.trim();
    const responsable = consulta.agenteAsignadoId ?? usuario?.id;
    try {
      if (quePaso.trim()) {
        const cuando = dia ? ` (${dia.split('-').reverse().slice(0, 2).join('/')}${hora ? ` ${hora}` : ''})` : '';
        await apiPost('/interacciones', {
          contactoId: consulta.contactoId,
          consultaId: consulta.id,
          tipo,
          fecha: new Date().toISOString(),
          resumen: sigue ? `${quePaso.trim()}\n\nSigue: ${sigue}${cuando}` : quePaso.trim(),
        });
      }
      let agendado: string | null = null;
      if (agendaPaso && responsable) {
        const titulo = `${sigue} — ${nombre}`;
        if (hora) {
          const fechaHora = new Date(`${dia}T${hora}:00-03:00`).toISOString();
          await apiPost('/eventos-agenda', {
            tipoEventoCodigo: tipoSigue,
            titulo,
            descripcion: quePaso.trim() || undefined,
            fechaHora,
            duracionMinutos: tipoSigue === 'visita' ? 60 : 30,
            agenteAsignadoId: responsable,
            contactoId: consulta.contactoId,
          });
          agendado = `Quedó en la agenda: ${formatFechaHora(fechaHora)}`;
        } else {
          await apiPost('/tareas', {
            titulo,
            descripcion: quePaso.trim() || undefined,
            prioridad: 'MEDIA',
            asignadoAId: responsable,
            fechaVencimiento: dia,
            contactoId: consulta.contactoId,
          });
          agendado = `Quedó como tarea para el ${dia.split('-').reverse().join('/')}.`;
        }
      }
      window.dispatchEvent(new Event(EVENTO_INTERACCION_GUARDADA));
      window.dispatchEvent(new Event(EVENTO_PROXIMO_PASO));
      descartar();
      setAviso(['Seguimiento guardado.', agendado].filter(Boolean).join(' '));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el seguimiento.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className={styles.tarjeta} aria-labelledby="nuevo-seguimiento">
      <h2 id="nuevo-seguimiento" className={styles.tituloSeccion}>
        Nuevo seguimiento
      </h2>
      {aviso && (
        <p className={styles.aviso} role="status">
          {aviso}
          <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso(null)}>
            ×
          </button>
        </p>
      )}

      <div className={styles.dictado}>
        {puedeGrabar && (
          <button
            type="button"
            className={clsx(styles.microfono, grabando && styles.microfonoGrabando)}
            onClick={grabando ? terminarGrabacion : empezarGrabacion}
            disabled={procesando}
            aria-label={grabando ? 'Terminar de grabar' : 'Dictar el seguimiento'}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {grabando ? (
                <rect x="7" y="7" width="10" height="10" rx="1.5" />
              ) : (
                <>
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 10a7 7 0 0 0 14 0M12 17v5" />
                </>
              )}
            </svg>
          </button>
        )}
        <p className={styles.ayuda}>
          {grabando
            ? `Grabando… ${segundos}s. Tocá de nuevo para terminar.`
            : procesando
              ? 'Ordenando lo que contaste…'
              : puedeGrabar
                ? 'Tocá el micrófono y contá qué pasó y qué sigue. Si decís un día y una hora, lo agendo.'
                : 'Escribí qué pasó y qué sigue.'}
        </p>
      </div>

      <div className={styles.campos}>
        <div className={styles.tiposPaso} role="radiogroup" aria-label="Cómo fue">
          {TIPOS_PASO.map((t) => (
            <button
              key={t.tipo}
              type="button"
              role="radio"
              aria-checked={tipo === t.tipo}
              className={clsx(styles.chip, tipo === t.tipo && styles.chipActivo)}
              onClick={() => setTipo(t.tipo)}
            >
              {t.etiqueta}
            </button>
          ))}
        </div>
        <label className={styles.campo}>
          <span className={styles.rotulo}>Qué pasó</span>
          <textarea
            rows={3}
            value={quePaso}
            onChange={(e) => setQuePaso(e.target.value)}
            placeholder="La llamé, le interesa el de Mitre pero quiere verlo con la pareja…"
          />
        </label>
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={ordenarTexto}
            disabled={!quePaso.trim() || procesando || grabando}
          >
            Ordenar texto con IA
          </Button>
        </div>

        <label className={styles.campo}>
          <span className={styles.rotulo}>Qué sigue</span>
          <input
            value={queSigue}
            onChange={(e) => setQueSigue(e.target.value)}
            placeholder="Mostrarle el departamento de Mitre"
          />
        </label>
        <div className={styles.filaCampos}>
          <label className={styles.campo}>
            <span className={styles.rotulo}>Día</span>
            <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
          </label>
          <label className={styles.campo}>
            <span className={styles.rotulo}>Hora (opcional)</span>
            <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </label>
          <label className={styles.campo}>
            <span className={styles.rotulo}>Tipo</span>
            <select
              value={tipoSigue}
              onChange={(e) => setTipoSigue(e.target.value as TipoSigue)}
              disabled={!hora}
            >
              {TIPOS_SIGUE.map((t) => (
                <option key={t.codigo} value={t.codigo}>
                  {t.etiqueta}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className={styles.check}>
          <input type="checkbox" checked={agendar} onChange={(e) => setAgendar(e.target.checked)} />
          Agendar en el sistema{' '}
          <span className={styles.ayuda}>
            (con hora va a la agenda y a Google Calendar si quien la sigue lo conectó; sin hora, queda
            como tarea)
          </span>
        </label>
        {faltaDia && <p className={styles.error}>Elegí el día para agendar lo que sigue.</p>}
        {error && <p className={styles.error}>{error}</p>}
      </div>

      <div className={styles.acciones}>
        <Button variant="ghost" onClick={descartar} disabled={enviando}>
          Descartar
        </Button>
        <Button variant="primary" onClick={guardar} disabled={!puedeGuardar}>
          {enviando ? 'Guardando…' : 'Guardar seguimiento'}
        </Button>
      </div>
    </section>
  );
}

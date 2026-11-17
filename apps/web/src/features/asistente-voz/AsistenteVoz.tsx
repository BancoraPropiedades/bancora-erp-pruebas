'use client';

import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { apiPost, apiPostFormulario } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { Button } from '@/shared/ui';
import { Grabadora, MAX_SEGUNDOS } from './grabacion';
import styles from './asistente.module.css';

type Accion =
  | { tipo: 'nota'; titulo: string | null; contenido: string | null; items: string[] | null }
  | { tipo: 'recordatorio'; titulo: string; recordatorioAt: string }
  | { tipo: 'tarea'; titulo: string; descripcion: string | null; fechaVencimiento: string | null; prioridad: 'BAJA' | 'MEDIA' | 'ALTA' };

interface Interpretacion {
  transcripcion: string;
  acciones: Accion[];
  aclaracion: string | null;
}

type Paso = 'inicio' | 'grabando' | 'procesando' | 'revision' | 'listo';

const ETIQUETA: Record<Accion['tipo'], string> = { nota: 'Nota', recordatorio: 'Recordatorio', tarea: 'Tarea' };

/** `YYYY-MM-DDTHH:mm` en hora argentina (para editar un recordatorio). */
function aLocal(iso: string): string {
  return new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 16);
}
function deLocal(local: string): string {
  return new Date(`${local}:00-03:00`).toISOString();
}

/**
 * Asistente por voz de Mis notas (2026-11-17, pedido del usuario): un botón
 * flotante abre una ventana donde se dicta (o escribe) una instrucción.
 * Gemini propone notas, recordatorios y tareas; se revisan, se corrigen y
 * recién al confirmar se guardan (notas privadas, tareas propias).
 */
export function AsistenteVoz({ onGuardado }: { onGuardado: () => void }) {
  const { usuario } = useSession();
  const [abierto, setAbierto] = useState(false);
  const [paso, setPaso] = useState<Paso>('inicio');
  const [segundos, setSegundos] = useState(0);
  const [texto, setTexto] = useState('');
  const [resultado, setResultado] = useState<Interpretacion | null>(null);
  const [acciones, setAcciones] = useState<(Accion & { incluir: boolean })[]>([]);
  const [resumen, setResumen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const grabadora = useRef<Grabadora | null>(null);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);

  const puedeGrabar = typeof window !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';

  useEffect(() => () => {
    grabadora.current?.cancelar();
    if (reloj.current) clearInterval(reloj.current);
  }, []);

  // A los 2 minutos se corta y se envía sola.
  useEffect(() => {
    if (paso === 'grabando' && segundos >= MAX_SEGUNDOS) void terminarGrabacion();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- terminarGrabacion lee refs; solo importa el tiempo
  }, [segundos, paso]);

  function reiniciar() {
    setPaso('inicio');
    setSegundos(0);
    setTexto('');
    setResultado(null);
    setAcciones([]);
    setResumen(null);
    setError(null);
  }

  async function empezarGrabacion() {
    setError(null);
    try {
      grabadora.current = new Grabadora();
      await grabadora.current.empezar();
      setPaso('grabando');
      setSegundos(0);
      reloj.current = setInterval(() => setSegundos((s) => s + 1), 1000);
    } catch {
      setError('No se pudo usar el micrófono. Revisá que el navegador tenga permiso para usarlo.');
    }
  }

  async function terminarGrabacion() {
    if (reloj.current) clearInterval(reloj.current);
    reloj.current = null;
    const g = grabadora.current;
    grabadora.current = null;
    if (!g) return;
    setPaso('procesando');
    try {
      const wav = await g.terminar();
      const formulario = new FormData();
      formulario.append('audio', wav, 'instruccion.wav');
      mostrar(await apiPostFormulario<Interpretacion>('/asistente/interpretar', formulario));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo interpretar el audio.');
      setPaso('inicio');
    }
  }

  async function enviarTexto() {
    if (!texto.trim()) return;
    setPaso('procesando');
    setError(null);
    try {
      const formulario = new FormData();
      formulario.append('texto', texto.trim());
      mostrar(await apiPostFormulario<Interpretacion>('/asistente/interpretar', formulario));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo interpretar la instrucción.');
      setPaso('inicio');
    }
  }

  function mostrar(r: Interpretacion) {
    setResultado(r);
    setAcciones(r.acciones.map((a) => ({ ...a, incluir: true })));
    setPaso('revision');
  }

  const cambiar = (i: number, cambio: Partial<Accion & { incluir: boolean }>) =>
    setAcciones((lista) => lista.map((a, j) => (j === i ? ({ ...a, ...cambio } as typeof a) : a)));

  async function guardar() {
    if (!usuario) return;
    setPaso('procesando');
    setError(null);
    const hechas: string[] = [];
    try {
      for (const a of acciones.filter((x) => x.incluir)) {
        if (a.tipo === 'nota') {
          await apiPost('/notas-personales', {
            titulo: a.titulo || undefined,
            contenido: a.items?.length ? undefined : a.contenido || undefined,
            items: a.items?.length ? a.items.map((t) => ({ texto: t })) : undefined,
          });
        } else if (a.tipo === 'recordatorio') {
          await apiPost('/tareas', { titulo: a.titulo, asignadoAId: usuario.id, recordatorioAt: a.recordatorioAt });
        } else {
          await apiPost('/tareas', {
            titulo: a.titulo,
            descripcion: a.descripcion || undefined,
            asignadoAId: usuario.id,
            fechaVencimiento: a.fechaVencimiento || undefined,
            prioridad: a.prioridad,
          });
        }
        hechas.push(ETIQUETA[a.tipo].toLowerCase());
      }
      onGuardado();
      setResumen(`Listo: se ${hechas.length === 1 ? 'guardó' : 'guardaron'} ${hechas.length === 1 ? `1 ${hechas[0]}` : `${hechas.length} registros`}.`);
      setPaso('listo');
    } catch (err) {
      setError(
        `${hechas.length ? `Se guardaron ${hechas.length}, pero ` : ''}${err instanceof Error ? err.message : 'no se pudo guardar.'}`,
      );
      setPaso('revision');
    }
  }

  const seleccionadas = acciones.filter((a) => a.incluir).length;

  return (
    <>
      {!abierto && (
        <button
          type="button"
          className={styles.flotante}
          onClick={() => {
            reiniciar();
            setAbierto(true);
          }}
          aria-label="Asistente por voz: dictá una nota o un recordatorio"
          title="Dictá una nota o un recordatorio"
        >
          🎙️
        </button>
      )}
      {abierto && (
        <section className={styles.ventana} role="dialog" aria-label="Asistente por voz">
          <header className={styles.cabecera}>
            <strong>Asistente</strong>
            <button
              type="button"
              className={styles.cerrar}
              aria-label="Cerrar"
              onClick={() => {
                grabadora.current?.cancelar();
                if (reloj.current) clearInterval(reloj.current);
                setAbierto(false);
              }}
            >
              ×
            </button>
          </header>

          <div className={styles.cuerpo}>
            {(paso === 'inicio' || paso === 'grabando') && (
              <>
                <p className={styles.ayuda}>
                  Decí qué querés registrar. Por ejemplo: <em>«Recordame mañana a las 10 llamar a Lucía, y anotá que para Melipal llevo llaves y cartel»</em>.
                </p>
                {puedeGrabar && (
                  <button
                    type="button"
                    className={clsx(styles.microfono, paso === 'grabando' && styles.grabando)}
                    onClick={() => void (paso === 'grabando' ? terminarGrabacion() : empezarGrabacion())}
                    aria-label={paso === 'grabando' ? 'Terminar y enviar' : 'Empezar a grabar'}
                  >
                    {paso === 'grabando' ? '■' : '🎙️'}
                  </button>
                )}
                {paso === 'grabando' ? (
                  <p className={styles.estado}>
                    Grabando… {Math.floor(segundos / 60)}:{String(segundos % 60).padStart(2, '0')} — tocá para terminar
                  </p>
                ) : (
                  <>
                    {puedeGrabar && <p className={styles.estado}>Tocá el micrófono para hablar (hasta 2 minutos)</p>}
                    <textarea
                      className={styles.texto}
                      rows={2}
                      value={texto}
                      onChange={(e) => setTexto(e.target.value)}
                      placeholder="…o escribilo acá"
                      maxLength={4000}
                    />
                    <Button size="sm" variant="secondary" disabled={!texto.trim()} onClick={() => void enviarTexto()}>
                      Interpretar
                    </Button>
                  </>
                )}
              </>
            )}

            {paso === 'procesando' && <p className={styles.estado}>Procesando con Gemini…</p>}

            {paso === 'revision' && resultado && (
              <>
                {resultado.transcripcion && (
                  <p className={styles.transcripcion}>
                    <span>Entendí:</span> «{resultado.transcripcion}»
                  </p>
                )}
                {resultado.aclaracion && <p className={styles.aviso}>{resultado.aclaracion}</p>}
                {acciones.length === 0 ? (
                  <p className={styles.ayuda}>No encontré nada para registrar. Probá de nuevo, más concreto.</p>
                ) : (
                  <ul className={styles.acciones}>
                    {acciones.map((a, i) => (
                      <li key={i} className={clsx(styles.accion, !a.incluir && styles.descartada)}>
                        <label className={styles.incluir}>
                          <input type="checkbox" checked={a.incluir} onChange={(e) => cambiar(i, { incluir: e.target.checked })} />
                          <span className={styles.tipo}>{ETIQUETA[a.tipo]}</span>
                        </label>
                        <input
                          className={styles.campo}
                          value={a.titulo ?? ''}
                          placeholder={a.tipo === 'nota' ? 'Título (opcional)' : 'Qué'}
                          onChange={(e) => cambiar(i, { titulo: e.target.value })}
                        />
                        {a.tipo === 'nota' && a.items && (
                          <ul className={styles.items}>
                            {a.items.map((t, j) => (
                              <li key={j}>☐ {t}</li>
                            ))}
                          </ul>
                        )}
                        {a.tipo === 'nota' && !a.items && (
                          <textarea className={styles.campo} rows={2} value={a.contenido ?? ''} onChange={(e) => cambiar(i, { contenido: e.target.value })} />
                        )}
                        {a.tipo === 'recordatorio' && (
                          <input
                            className={styles.campo}
                            type="datetime-local"
                            value={aLocal(a.recordatorioAt)}
                            onChange={(e) => e.target.value && cambiar(i, { recordatorioAt: deLocal(e.target.value) })}
                          />
                        )}
                        {a.tipo === 'tarea' && (
                          <input
                            className={styles.campo}
                            type="date"
                            value={a.fechaVencimiento ?? ''}
                            onChange={(e) => cambiar(i, { fechaVencimiento: e.target.value || null })}
                            aria-label="Vencimiento"
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <div className={styles.botones}>
                  <Button size="sm" variant="ghost" onClick={reiniciar}>
                    Empezar de nuevo
                  </Button>
                  <Button size="sm" variant="primary" disabled={seleccionadas === 0} onClick={() => void guardar()}>
                    Guardar {seleccionadas > 1 ? `(${seleccionadas})` : ''}
                  </Button>
                </div>
              </>
            )}

            {paso === 'listo' && (
              <>
                <p className={styles.ok}>{resumen}</p>
                <p className={styles.ayuda}>Los recordatorios y tareas quedaron en Productividad → Tareas.</p>
                <Button size="sm" variant="secondary" onClick={reiniciar}>
                  Dictar otra
                </Button>
              </>
            )}

            {error && <p className={styles.error}>{error}</p>}
          </div>
        </section>
      )}
    </>
  );
}

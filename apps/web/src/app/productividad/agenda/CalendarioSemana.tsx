'use client';

import clsx from 'clsx';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { EventoAgenda, Tarea } from '@/shared/lib/api/types';
import {
  asignarCarriles,
  diasDeSemana,
  etiquetaDiaCorta,
  formatHora,
  hoyArgentina,
  numeroDeDia,
  partesArgentina,
  ubicarEventos,
} from './calendario-utils';
import { estaVencida, TareaChip } from './TareaChip';
import styles from './agenda.module.css';

const ALTO_HORA_PX = 48;
const HORAS = Array.from({ length: 24 }, (_, h) => h);
/** Al abrir, la grilla arranca mostrando las 8:00 — el horario de trabajo, no la madrugada. */
const HORA_SCROLL_INICIAL = 8;
const ALTO_MINIMO_PX = 20;

interface CalendarioSemanaProps {
  dia: string;
  eventos: EventoAgenda[];
  /** Tareas con vencimiento, por día (`tareasPorDia`) — van en la fila "todo el día". */
  tareas: Map<string, Tarea[]>;
  onTareaClick: (tarea: Tarea) => void;
  onEventoClick: (evento: EventoAgenda) => void;
  onHuecoClick: (dia: string, minutos: number) => void;
}

/** Grilla semanal por hora, estilo Google Calendar: bloques proporcionales a la duración, superpuestos lado a lado. */
export function CalendarioSemana({ dia, eventos, tareas, onTareaClick, onEventoClick, onHuecoClick }: CalendarioSemanaProps) {
  const dias = diasDeSemana(dia);
  const hoy = hoyArgentina();
  const porDia = ubicarEventos(eventos);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [ahora, setAhora] = useState(() => partesArgentina(new Date()));

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = HORA_SCROLL_INICIAL * ALTO_HORA_PX;
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setAhora(partesArgentina(new Date())), 60_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className={styles.semana} style={{ '--alto-hora': `${ALTO_HORA_PX}px` } as CSSProperties}>
      <div className={styles.semanaCabecera}>
        <div />
        {dias.map((d) => (
          <div key={d} className={clsx(d === hoy && styles.hoy)}>
            <span className={styles.cabeceraDiaNombre}>{etiquetaDiaCorta(d)}</span>
            <span className={styles.cabeceraDiaNumero}>{numeroDeDia(d)}</span>
          </div>
        ))}
      </div>

      <div className={styles.semanaTodoElDia}>
        <div>todo el día</div>
        {dias.map((d) => (
          <div key={d}>
            {(tareas.get(d) ?? []).map((tarea) => (
              <TareaChip key={tarea.id} tarea={tarea} vencida={estaVencida(tarea, hoy)} onClick={onTareaClick} />
            ))}
            {(porDia.get(d) ?? [])
              .filter((u) => u.todoElDia)
              .map(({ evento }) => (
                <button
                  key={evento.id}
                  type="button"
                  className={clsx(styles.chip, styles[`tipo_${evento.tipoEvento.codigo}`] ?? styles.tipo_otro, styles[`estado_${evento.estado}`])}
                  title={evento.titulo}
                  onClick={() => onEventoClick(evento)}
                >
                  <span className={styles.chipTitulo}>{evento.titulo}</span>
                </button>
              ))}
          </div>
        ))}
      </div>

      <div className={styles.semanaScroll} ref={scrollRef}>
        <div className={styles.semanaGrilla}>
          <div className={styles.gutter}>
            {HORAS.map((h) => (
              <div key={h} className={styles.gutterHora}>
                {formatHora(h * 60)}
              </div>
            ))}
          </div>

          {dias.map((d) => {
            const conHora = (porDia.get(d) ?? []).filter((u) => !u.todoElDia);
            return (
              <div key={d} className={styles.columnaDia}>
                {HORAS.map((h) => (
                  <div key={h} className={styles.franja} onClick={() => onHuecoClick(d, h * 60)} />
                ))}

                {asignarCarriles(conHora).map(({ item, carril, carriles }) => {
                  const { evento, inicioMin, finMin } = item;
                  const alto = Math.max(((finMin - inicioMin) / 60) * ALTO_HORA_PX, ALTO_MINIMO_PX);
                  const ancho = 100 / carriles;
                  return (
                    <button
                      key={evento.id}
                      type="button"
                      className={clsx(styles.bloque, styles[`tipo_${evento.tipoEvento.codigo}`] ?? styles.tipo_otro, styles[`estado_${evento.estado}`])}
                      style={{
                        top: (inicioMin / 60) * ALTO_HORA_PX,
                        height: alto - 2,
                        left: `calc(${carril * ancho}% + 2px)`,
                        width: `calc(${ancho}% - 4px)`,
                      }}
                      title={`${formatHora(inicioMin)} – ${formatHora(finMin)} · ${evento.titulo}`}
                      onClick={() => onEventoClick(evento)}
                    >
                      <span className={styles.bloqueTitulo}>{evento.titulo}</span>
                      {alto >= 36 && (
                        <span className={styles.bloqueHora}>
                          {formatHora(inicioMin)} – {formatHora(finMin)}
                        </span>
                      )}
                    </button>
                  );
                })}

                {d === ahora.dia && <div className={styles.lineaAhora} style={{ top: (ahora.minutos / 60) * ALTO_HORA_PX }} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

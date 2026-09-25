'use client';

import clsx from 'clsx';
import type { EventoAgenda, Tarea } from '@/shared/lib/api/types';
import { formatHora, hoyArgentina, NOMBRES_DIAS, numeroDeDia, semanasDelMes, ubicarEventos } from './calendario-utils';
import { estaVencida, TareaChip } from './TareaChip';
import styles from './agenda.module.css';

const MAX_CHIPS = 3;
const HORA_SUGERIDA_MIN = 10 * 60;

interface CalendarioMesProps {
  dia: string;
  eventos: EventoAgenda[];
  /** Tareas con vencimiento, por día (`tareasPorDia`). */
  tareas: Map<string, Tarea[]>;
  onTareaClick: (tarea: Tarea) => void;
  onEventoClick: (evento: EventoAgenda) => void;
  onDiaClick: (dia: string) => void;
  onHuecoClick: (dia: string, minutos: number) => void;
}

/** Grilla mensual lunes-domingo: hasta 3 chips por día (primero las Tareas que vencen, después los eventos) y "+N más" que abre la semana de ese día. */
export function CalendarioMes({ dia, eventos, tareas, onTareaClick, onEventoClick, onDiaClick, onHuecoClick }: CalendarioMesProps) {
  const semanas = semanasDelMes(dia);
  const mes = dia.slice(0, 7);
  const hoy = hoyArgentina();
  const porDia = ubicarEventos(eventos);

  return (
    <div className={styles.mes}>
      <div className={styles.mesCabecera}>
        {NOMBRES_DIAS.map((nombre) => (
          <div key={nombre}>{nombre}</div>
        ))}
      </div>
      {semanas.map((semana) => (
        <div key={semana[0]} className={styles.mesSemana}>
          {semana.map((d) => {
            const delDia = porDia.get(d) ?? [];
            const tareasDelDia = (tareas.get(d) ?? []).slice(0, MAX_CHIPS);
            const visibles = delDia.slice(0, MAX_CHIPS - tareasDelDia.length);
            const resto = (tareas.get(d)?.length ?? 0) + delDia.length - tareasDelDia.length - visibles.length;
            return (
              <div
                key={d}
                className={clsx(styles.mesDia, d.slice(0, 7) !== mes && styles.fueraDeMes, d === hoy && styles.hoy)}
                onClick={() => onHuecoClick(d, HORA_SUGERIDA_MIN)}
              >
                <button
                  type="button"
                  className={styles.numeroDia}
                  title="Ver la semana"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDiaClick(d);
                  }}
                >
                  {numeroDeDia(d)}
                </button>
                {tareasDelDia.map((tarea) => (
                  <TareaChip key={tarea.id} tarea={tarea} vencida={estaVencida(tarea, hoy)} onClick={onTareaClick} />
                ))}
                {visibles.map(({ evento, inicioMin, todoElDia }) => (
                  <button
                    key={evento.id}
                    type="button"
                    className={clsx(styles.chip, styles[`tipo_${evento.tipoEvento.codigo}`] ?? styles.tipo_otro, styles[`estado_${evento.estado}`])}
                    title={evento.titulo}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEventoClick(evento);
                    }}
                  >
                    {!todoElDia && <span className={styles.chipHora}>{formatHora(inicioMin)}</span>}
                    <span className={styles.chipTitulo}>{evento.titulo}</span>
                  </button>
                ))}
                {resto > 0 && (
                  <button
                    type="button"
                    className={styles.masEventos}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDiaClick(d);
                    }}
                  >
                    +{resto} más
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

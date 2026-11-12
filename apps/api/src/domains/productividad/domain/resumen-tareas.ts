/**
 * Resumen de Tareas por responsable (2026-11-12, fase 3 del plan de
 * mejoras). Función pura: cuenta sobre las Tareas ya leídas, incluidas las
 * archivadas (archivar las saca de la lista, no de la historia).
 */
export interface TareaParaResumen {
  asignadoAId: string;
  estado: 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | 'CANCELADA';
  createdAt: Date;
  fechaVencimiento: Date | null;
  completadaAt: Date | null;
}

export interface ResumenResponsable {
  usuarioId: string;
  /** Abiertas hoy (pendientes o en progreso), sin importar el período. */
  abiertas: number;
  /** Abiertas con vencimiento anterior a hoy. */
  vencidas: number;
  /** Asignadas con fecha de creación dentro del período. */
  creadas: number;
  /** Completadas dentro del período… */
  completadas: number;
  /** …de las cuales, a tiempo (el día del vencimiento o antes) o con atraso. Sin vencimiento no suma a ninguna. */
  aTiempo: number;
  conAtraso: number;
  canceladasEnPeriodo: number;
}

const dia = (fecha: Date) => fecha.toISOString().slice(0, 10);

/**
 * `hoy` es la fecha argentina (YYYY-MM-DD); el período es [desde, hasta)
 * en instantes. El vencimiento es `@db.Date` (medianoche UTC): se compara
 * por día. Una completada "a tiempo" es la que se cerró, en hora argentina,
 * el día del vencimiento o antes.
 */
export function resumirTareas(
  tareas: TareaParaResumen[],
  periodo: { desde: Date; hasta: Date },
  hoy: string,
  canceladasEnPeriodo: Map<string, number> = new Map(),
): ResumenResponsable[] {
  const porUsuario = new Map<string, ResumenResponsable>();
  const de = (usuarioId: string) => {
    let r = porUsuario.get(usuarioId);
    if (!r) {
      r = { usuarioId, abiertas: 0, vencidas: 0, creadas: 0, completadas: 0, aTiempo: 0, conAtraso: 0, canceladasEnPeriodo: canceladasEnPeriodo.get(usuarioId) ?? 0 };
      porUsuario.set(usuarioId, r);
    }
    return r;
  };
  const enPeriodo = (fecha: Date) => fecha >= periodo.desde && fecha < periodo.hasta;
  for (const t of tareas) {
    const r = de(t.asignadoAId);
    const abierta = t.estado === 'PENDIENTE' || t.estado === 'EN_PROGRESO';
    if (abierta) {
      r.abiertas++;
      if (t.fechaVencimiento && dia(t.fechaVencimiento) < hoy) r.vencidas++;
    }
    if (enPeriodo(t.createdAt)) r.creadas++;
    if (t.estado === 'COMPLETADA' && t.completadaAt && enPeriodo(t.completadaAt)) {
      r.completadas++;
      if (t.fechaVencimiento) {
        const diaCierre = diaArgentina(t.completadaAt);
        if (diaCierre <= dia(t.fechaVencimiento)) r.aTiempo++;
        else r.conAtraso++;
      }
    }
  }
  for (const [usuarioId] of canceladasEnPeriodo) de(usuarioId);
  return [...porUsuario.values()];
}

/** Día en Argentina (UTC−3, sin horario de verano). */
export function diaArgentina(instante: Date): string {
  return new Date(instante.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
}

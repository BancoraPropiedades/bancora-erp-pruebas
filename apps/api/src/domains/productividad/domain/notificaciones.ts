/**
 * Notificaciones de la campana (2026-11-17, punto 2.4 del plan de mejoras).
 * Se calculan al pedirlas a partir de las Tareas, la Agenda y las
 * asignaciones; no hay una tabla de notificaciones. Lo único que se guarda
 * es hasta cuándo vio cada usuario (`usuarios.notificaciones_vistas_at`).
 */
export type TipoNotificacion =
  | 'TAREA_VENCIDA'
  | 'TAREA_HOY'
  | 'RECORDATORIO'
  | 'EVENTO_HOY'
  | 'TAREA_ASIGNADA'
  | 'CONSULTA_ASIGNADA'
  /** Un contacto cumple años hoy (2026-11-18): para saludarlo. */
  | 'CUMPLEANOS'
  /** Tesorería (2026-12-02): cuotas de depósito o comisiones vencidas o que vencen hoy. */
  | 'COBROS_VENCIDOS'
  /** Alquileres (2026-12-02): aumentos por índice que tocan esta semana o ya pasaron sin confirmar. */
  | 'AUMENTOS_ALQUILER'
  /** Solo administradores (2026-11-17): la revisión nocturna encontró diferencias con la web. */
  | 'WEB_DIFERENCIAS';

export interface Notificacion {
  /** Estable entre pedidos (tipo + entidad): sirve de clave en la web. */
  id: string;
  tipo: TipoNotificacion;
  titulo: string;
  detalle: string;
  /** Desde cuándo es relevante: si es posterior a la última vez que el usuario abrió la campana, es nueva. */
  fecha: Date;
  href: string;
  nueva: boolean;
}

/** Orden: lo nuevo primero; dentro de cada grupo, lo más urgente y después lo más reciente. */
const PRIORIDAD: Record<TipoNotificacion, number> = {
  RECORDATORIO: 0,
  EVENTO_HOY: 1,
  TAREA_VENCIDA: 2,
  TAREA_HOY: 3,
  TAREA_ASIGNADA: 4,
  CONSULTA_ASIGNADA: 5,
  CUMPLEANOS: 6,
  COBROS_VENCIDOS: 2,
  AUMENTOS_ALQUILER: 3,
  WEB_DIFERENCIAS: 7,
};

export function ordenarNotificaciones(lista: Notificacion[]): Notificacion[] {
  return [...lista].sort(
    (a, b) =>
      Number(b.nueva) - Number(a.nueva) ||
      PRIORIDAD[a.tipo] - PRIORIDAD[b.tipo] ||
      b.fecha.getTime() - a.fecha.getTime(),
  );
}

/** Marca como nuevas las posteriores a la última vez que se abrió la campana (nunca abierta: todas). */
export function marcarNuevas<T extends { fecha: Date }>(
  lista: T[],
  vistasAt: Date | null,
): (T & { nueva: boolean })[] {
  return lista.map((n) => ({ ...n, nueva: !vistasAt || n.fecha > vistasAt }));
}

/** Instante de las 00:00 en Argentina (UTC−3, sin horario de verano) del día que contiene `instante`. */
export function inicioDelDiaArgentina(instante: Date): Date {
  const dia = new Date(instante.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
  return new Date(`${dia}T03:00:00Z`);
}

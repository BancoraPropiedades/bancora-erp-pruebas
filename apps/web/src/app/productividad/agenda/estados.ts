import type { EstadoEventoAgenda } from '@/shared/lib/api/types';

/**
 * Estados alineados con Google Calendar (2026-09-22): Confirmado, Tentativo
 * y Cancelado son los de Google; Realizado/No realizado son el resultado
 * (en Google, color verde/rojo); Reprogramado es historial interno.
 */
export const ETIQUETA_ESTADO: Record<EstadoEventoAgenda, string> = {
  CONFIRMADO: 'Confirmado',
  TENTATIVO: 'Tentativo',
  CANCELADO: 'Cancelado',
  REALIZADO: 'Realizado',
  NO_REALIZADO: 'No realizado',
  REPROGRAMADO: 'Reprogramado',
};

export const VARIANTE_ESTADO: Record<EstadoEventoAgenda, 'neutral' | 'info' | 'success' | 'danger' | 'warning'> = {
  CONFIRMADO: 'info',
  TENTATIVO: 'warning',
  CANCELADO: 'neutral',
  REALIZADO: 'success',
  NO_REALIZADO: 'danger',
  REPROGRAMADO: 'neutral',
};

/** Vigente = todavía puede ocurrir. Son los únicos que se editan o resuelven. */
export function esVigente(estado: EstadoEventoAgenda): boolean {
  return estado === 'CONFIRMADO' || estado === 'TENTATIVO';
}

/** Lo que muestra el calendario: igual que Google, lo cancelado no aparece y lo reprogramado ya tiene su reemplazo. */
export function seVeEnCalendario(estado: EstadoEventoAgenda): boolean {
  return estado !== 'CANCELADO' && estado !== 'REPROGRAMADO';
}

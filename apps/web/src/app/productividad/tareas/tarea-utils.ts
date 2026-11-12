import type { Tarea } from '@/shared/lib/api/types';
import { formatHora, partesArgentina } from '../agenda/calendario-utils';

/** La creó el usuario para sí: la puede editar y cancelar (2026-11-12, mismo criterio que la API). */
export function esTareaPropia(tarea: Tarea, usuarioId: string | undefined): boolean {
  return Boolean(usuarioId) && tarea.createdBy === usuarioId && tarea.asignadoAId === usuarioId;
}

/** `YYYY-MM-DDTHH:mm` en hora argentina, para un `<input type="datetime-local">`. */
export function aDatetimeLocal(iso: string | null): string {
  if (!iso) return '';
  const { dia, minutos } = partesArgentina(iso);
  return `${dia}T${formatHora(minutos)}`;
}

/** "13 nov · 10:00" del recordatorio, en hora argentina. */
export function textoRecordatorio(iso: string): string {
  const { dia, minutos } = partesArgentina(iso);
  const fecha = new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return `${fecha} · ${formatHora(minutos)}`;
}

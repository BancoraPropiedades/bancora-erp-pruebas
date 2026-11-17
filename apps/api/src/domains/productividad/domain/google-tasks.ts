import { EstadoTarea } from '@prisma/client';

/**
 * Google Tasks (2026-11-17, punto 3.6 del plan de mejoras): cómo se ve una
 * Tarea en la lista "Bancora" del Google Tasks de su responsable y qué se
 * toma de vuelta. Funciones puras.
 *
 * Reglas:
 * - Viaja título, descripción (notas), vencimiento y si está completada.
 * - Google Tasks no guarda hora: una Tarea con "Recordarme" figura en el día
 *   del recordatorio y la hora queda indicada en las notas. Cambiarle la
 *   fecha desde Google no mueve el recordatorio (eso se hace en Bancora).
 * - Completada es definitiva en Bancora: si en Google se destilda una tarea
 *   ya completada, Bancora la vuelve a marcar completada en Google.
 * - Cancelada o archivada en Bancora → se borra de Google. Borrada en Google
 *   → la Tarea sigue en Bancora y no se vuelve a mandar a Google.
 */
export const NOMBRE_LISTA_GOOGLE_TASKS = 'Bancora';

/** Prefijo con el que se indica en las notas la hora de un "Recordarme". */
const PREFIJO_RECORDATORIO = '⏰ Recordatorio: ';

export interface TareaParaGoogle {
  titulo: string;
  descripcion: string | null;
  estado: EstadoTarea;
  fechaVencimiento: Date | null;
  recordatorioAt: Date | null;
}

export interface TareaEnGoogle {
  titulo: string;
  notas: string | null;
  vence: string | null;
  completada: boolean;
}

export interface TareaRemota extends TareaEnGoogle {
  borrada: boolean;
}

const fecha = (d: Date) => d.toISOString().slice(0, 10);

/** Fecha y hora de Argentina (UTC−3) de un instante. */
function enArgentina(d: Date): { fecha: string; hora: string } {
  const local = new Date(d.getTime() - 3 * 3600_000).toISOString();
  return { fecha: local.slice(0, 10), hora: local.slice(11, 16) };
}

export function tareaAGoogle(tarea: TareaParaGoogle): TareaEnGoogle {
  const recordatorio = tarea.recordatorioAt ? enArgentina(tarea.recordatorioAt) : null;
  const notas = [recordatorio ? `${PREFIJO_RECORDATORIO}${recordatorio.hora} h` : null, tarea.descripcion?.trim() || null]
    .filter(Boolean)
    .join('\n');
  return {
    titulo: tarea.titulo,
    notas: notas || null,
    vence: recordatorio?.fecha ?? (tarea.fechaVencimiento ? fecha(tarea.fechaVencimiento) : null),
    completada: tarea.estado === EstadoTarea.COMPLETADA,
  };
}

/** Las notas sin la línea del recordatorio que agrega Bancora. */
function descripcionDeNotas(notas: string | null): string | null {
  if (!notas) return null;
  const limpias = notas
    .split('\n')
    .filter((l) => !l.startsWith(PREFIJO_RECORDATORIO))
    .join('\n')
    .trim();
  return limpias || null;
}

export interface CambiosDesdeGoogle {
  titulo?: string;
  descripcion?: string | null;
  fechaVencimiento?: Date | null;
  estado?: EstadoTarea;
  /** Google quedó distinto de lo que Bancora permite (p. ej. se destildó algo completado): hay que volver a mandarle la Tarea. */
  corregirEnGoogle: boolean;
}

/** Qué cambiar en la Tarea según cómo quedó en Google. `null` si no hay nada. */
export function cambiosDesdeGoogle(tarea: TareaParaGoogle, remota: TareaRemota): CambiosDesdeGoogle | null {
  if (remota.borrada || tarea.estado === EstadoTarea.CANCELADA) return null;
  const actual = tareaAGoogle(tarea);
  const cambios: CambiosDesdeGoogle = { corregirEnGoogle: false };

  if (remota.titulo && remota.titulo !== tarea.titulo) cambios.titulo = remota.titulo.slice(0, 200);

  const descripcion = descripcionDeNotas(remota.notas);
  if (descripcion !== (tarea.descripcion?.trim() || null)) cambios.descripcion = descripcion?.slice(0, 5000) ?? null;

  if (remota.vence !== actual.vence) {
    if (tarea.recordatorioAt) cambios.corregirEnGoogle = true;
    else cambios.fechaVencimiento = remota.vence ? new Date(`${remota.vence}T00:00:00Z`) : null;
  }

  if (remota.completada && !actual.completada) cambios.estado = EstadoTarea.COMPLETADA;
  if (!remota.completada && actual.completada) cambios.corregirEnGoogle = true;

  const hayCambios = Object.keys(cambios).some((k) => k !== 'corregirEnGoogle');
  return hayCambios || cambios.corregirEnGoogle ? cambios : null;
}

/** Datos de una Tarea nueva creada en la lista "Bancora" de Google. `null` si no corresponde crearla. */
export function tareaNuevaDesdeGoogle(remota: TareaRemota): { titulo: string; descripcion: string | null; fechaVencimiento: Date | null } | null {
  // Google guarda la tarea mientras se escribe: sin título todavía no es nada.
  // Una tarea que ya llega completada no vale la pena traerla.
  if (remota.borrada || remota.completada || !remota.titulo) return null;
  return {
    titulo: remota.titulo.slice(0, 200),
    descripcion: descripcionDeNotas(remota.notas)?.slice(0, 5000) ?? null,
    fechaVencimiento: remota.vence ? new Date(`${remota.vence}T00:00:00Z`) : null,
  };
}

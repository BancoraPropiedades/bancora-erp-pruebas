/**
 * Asistente por voz de Mis notas (2026-11-17, pedido del usuario): Gemini
 * escucha la instrucción y propone qué registrar. Acá se arma el pedido y se
 * valida lo que vuelve — nunca se guarda nada sin que el usuario lo
 * confirme en la pantalla. Funciones puras.
 */
export type AccionPropuesta =
  | { tipo: 'nota'; titulo: string | null; contenido: string | null; items: string[] | null }
  | { tipo: 'recordatorio'; titulo: string; recordatorioAt: string }
  | { tipo: 'tarea'; titulo: string; descripcion: string | null; fechaVencimiento: string | null; prioridad: 'BAJA' | 'MEDIA' | 'ALTA' };

export interface Interpretacion {
  transcripcion: string;
  acciones: AccionPropuesta[];
  /** Si no se entendió o faltó un dato (p. ej. la hora de un recordatorio). */
  aclaracion: string | null;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** Fecha y hora de Argentina (UTC−3) como partes, para el prompt y para validar. */
export function ahoraArgentina(ahora: Date) {
  const local = new Date(ahora.getTime() - 3 * 3600_000);
  return {
    fecha: local.toISOString().slice(0, 10),
    hora: local.toISOString().slice(11, 16),
    diaSemana: DIAS[local.getUTCDay()]!,
  };
}

export function promptAsistente(ahora: Date, conAudio: boolean): string {
  const { fecha, hora, diaSemana } = ahoraArgentina(ahora);
  return `Sos el asistente de "Mis notas" de una inmobiliaria de Bariloche (Argentina). ${conAudio ? 'El audio adjunto es' : 'El texto de abajo es'} una instrucción en castellano rioplatense de un agente del equipo.
Ahora es ${diaSemana} ${fecha}, ${hora} (hora de Argentina). Resolvé "hoy", "mañana", "pasado", "el viernes", "en dos horas", etc. a partir de ese momento.

Devolvé SOLO un JSON con esta forma:
{
  "transcripcion": "lo que se dijo, transcripto fielmente",
  "acciones": [ ... ],
  "aclaracion": null o un texto breve si no se entendió algo o falta un dato
}
Cada acción es una de estas:
- Nota para recordar o anotar algo, sin fecha: {"tipo":"nota","titulo": texto corto o null,"contenido": texto o null,"items": lista de textos o null}. Usá "items" cuando dicte una lista (compras, pasos, cosas para llevar); si no, "contenido".
- Recordatorio, cuando pide que le avisen en un momento: {"tipo":"recordatorio","titulo": qué recordar,"fechaHora":"AAAA-MM-DDTHH:mm"} en hora de Argentina. Si dice el día pero no la hora, usá 09:00.
- Tarea, algo para hacer con o sin fecha límite pero sin aviso a una hora: {"tipo":"tarea","titulo": qué hacer,"descripcion": detalle o null,"fechaVencimiento":"AAAA-MM-DD" o null,"prioridad":"BAJA"|"MEDIA"|"ALTA"}.
Puede haber varias acciones en una misma instrucción. No inventes datos que no se dijeron. Los títulos, cortos y en imperativo o sustantivo ("Llamar a Lucía por la visita"). Si no hay nada para registrar, "acciones": [] y explicá en "aclaracion".${conAudio ? '' : '\n\nInstrucción:\n'}`;
}

const texto = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
};

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FECHA_HORA = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/;

/**
 * Valida y normaliza lo que devolvió Gemini: descarta acciones incompletas
 * o con fechas inválidas y pasa la hora de Argentina a un instante con zona.
 */
export function normalizarInterpretacion(crudo: unknown, ahora: Date): Interpretacion {
  const r = (typeof crudo === 'object' && crudo !== null ? crudo : {}) as Record<string, unknown>;
  const acciones: AccionPropuesta[] = [];
  const avisos: string[] = [];
  const lista = Array.isArray(r.acciones) ? r.acciones.slice(0, 10) : [];

  for (const a of lista) {
    if (typeof a !== 'object' || a === null) continue;
    const accion = a as Record<string, unknown>;
    if (accion.tipo === 'nota') {
      const items = Array.isArray(accion.items)
        ? accion.items.map((i) => texto(i, 500)).filter((i): i is string => Boolean(i)).slice(0, 100)
        : null;
      const titulo = texto(accion.titulo, 200);
      const contenido = items?.length ? null : texto(accion.contenido, 20_000);
      if (titulo || contenido || items?.length) acciones.push({ tipo: 'nota', titulo, contenido, items: items?.length ? items : null });
    } else if (accion.tipo === 'recordatorio') {
      const titulo = texto(accion.titulo, 200);
      const m = typeof accion.fechaHora === 'string' ? FECHA_HORA.exec(accion.fechaHora) : null;
      const instante = m ? new Date(`${m[1]}T${m[2]}:${m[3]}:00-03:00`) : null;
      if (!titulo) continue;
      if (!instante || Number.isNaN(instante.getTime())) {
        avisos.push(`No entendí cuándo avisarte "${titulo}".`);
        continue;
      }
      if (instante.getTime() < ahora.getTime() - 5 * 60_000) avisos.push(`El recordatorio "${titulo}" quedó en el pasado: revisá la fecha.`);
      acciones.push({ tipo: 'recordatorio', titulo, recordatorioAt: instante.toISOString() });
    } else if (accion.tipo === 'tarea') {
      const titulo = texto(accion.titulo, 200);
      if (!titulo) continue;
      const fecha = typeof accion.fechaVencimiento === 'string' && FECHA.test(accion.fechaVencimiento) ? accion.fechaVencimiento : null;
      const prioridad = accion.prioridad === 'BAJA' || accion.prioridad === 'ALTA' ? accion.prioridad : 'MEDIA';
      acciones.push({ tipo: 'tarea', titulo, descripcion: texto(accion.descripcion, 2000), fechaVencimiento: fecha, prioridad });
    }
  }

  const aclaracion = [texto(r.aclaracion, 500), ...avisos].filter(Boolean).join(' ') || null;
  return { transcripcion: texto(r.transcripcion, 5000) ?? '', acciones, aclaracion };
}

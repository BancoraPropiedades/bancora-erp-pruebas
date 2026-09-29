import type { EventoAgenda } from '@/shared/lib/api/types';

/**
 * Aritmética de calendario para la Agenda. Los días se manejan como
 * `YYYY-MM-DD` (fecha civil de Argentina) y se operan con `Date` en UTC —
 * así el huso del navegador nunca corre un evento de día.
 */

const TZ_ARGENTINA = 'America/Argentina/Buenos_Aires';
const DURACION_DEFECTO_MIN = 60;

const formateadorPartes = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ_ARGENTINA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Día civil y minuto del día (0-1439) de un instante, en Argentina. */
export function partesArgentina(iso: string | Date): { dia: string; minutos: number } {
  const partes = Object.fromEntries(formateadorPartes.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { dia: `${partes.year}-${partes.month}-${partes.day}`, minutos: Number(partes.hour) * 60 + Number(partes.minute) };
}

export function hoyArgentina(): string {
  return partesArgentina(new Date()).dia;
}

function aUTC(dia: string): Date {
  return new Date(`${dia}T00:00:00Z`);
}

export function sumarDias(dia: string, dias: number): string {
  const fecha = aUTC(dia);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

export function sumarMeses(dia: string, meses: number): string {
  const fecha = aUTC(dia);
  fecha.setUTCDate(1);
  fecha.setUTCMonth(fecha.getUTCMonth() + meses);
  return fecha.toISOString().slice(0, 10);
}

/** Lunes de la semana del día dado (semana de lunes a domingo, como se usa en Argentina). */
export function inicioDeSemana(dia: string): string {
  const diaSemana = aUTC(dia).getUTCDay(); // 0 = domingo
  return sumarDias(dia, -((diaSemana + 6) % 7));
}

export function diasDeSemana(dia: string): string[] {
  const lunes = inicioDeSemana(dia);
  return Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
}

/** Semanas completas (lunes a domingo) que cubren el mes del día dado. */
export function semanasDelMes(dia: string): string[][] {
  const primero = `${dia.slice(0, 7)}-01`;
  const mes = primero.slice(0, 7);
  const semanas: string[][] = [];
  let lunes = inicioDeSemana(primero);
  while (semanas.length === 0 || lunes.slice(0, 7) === mes) {
    semanas.push(Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)));
    lunes = sumarDias(lunes, 7);
  }
  return semanas;
}

export function numeroDeDia(dia: string): number {
  return Number(dia.slice(8, 10));
}

export function tituloMes(dia: string): string {
  return mayusculaInicial(aUTC(dia).toLocaleDateString('es-AR', { timeZone: 'UTC', month: 'long', year: 'numeric' }));
}

export function tituloSemana(dia: string): string {
  const [lunes, , , , , , domingo] = diasDeSemana(dia);
  const opciones: Intl.DateTimeFormatOptions = { timeZone: 'UTC', day: 'numeric', month: 'short' };
  const desde = aUTC(lunes!).toLocaleDateString('es-AR', opciones);
  const hasta = aUTC(domingo!).toLocaleDateString('es-AR', { ...opciones, year: 'numeric' });
  return `${desde} – ${hasta}`.replace(' de ', ' ');
}

export function etiquetaDiaCorta(dia: string): string {
  return aUTC(dia).toLocaleDateString('es-AR', { timeZone: 'UTC', weekday: 'short' }).replace('.', '');
}

export const NOMBRES_DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

export function formatHora(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** `YYYY-MM-DDTHH:mm` para prellenar un `<input type="datetime-local">`. */
export function valorDatetimeLocal(dia: string, minutos: number): string {
  return `${dia}T${formatHora(minutos)}`;
}

export interface EventoEnCalendario {
  evento: EventoAgenda;
  dia: string;
  inicioMin: number;
  finMin: number;
  todoElDia: boolean;
}

/** Ubica cada evento en su día (Argentina). Un evento de 24 h o más que arranca a medianoche es "de todo el día". */
export function ubicarEventos(eventos: EventoAgenda[]): Map<string, EventoEnCalendario[]> {
  const porDia = new Map<string, EventoEnCalendario[]>();
  for (const evento of eventos) {
    const { dia, minutos } = partesArgentina(evento.fechaHora);
    const duracion = evento.duracionMinutos ?? DURACION_DEFECTO_MIN;
    const todoElDia = minutos === 0 && duracion >= 24 * 60;
    const ubicado: EventoEnCalendario = {
      evento,
      dia,
      inicioMin: minutos,
      finMin: Math.min(minutos + duracion, 24 * 60),
      todoElDia,
    };
    if (!porDia.has(dia)) porDia.set(dia, []);
    porDia.get(dia)!.push(ubicado);
  }
  for (const lista of porDia.values()) lista.sort((a, b) => a.inicioMin - b.inicioMin);
  return porDia;
}

/**
 * Carriles para eventos superpuestos en la vista semanal: cada evento
 * recibe su columna dentro del grupo con el que se pisa, y cuántas columnas
 * tiene ese grupo — mismo reparto lado a lado que usa Google Calendar.
 */
export function asignarCarriles(eventos: EventoEnCalendario[]): { item: EventoEnCalendario; carril: number; carriles: number }[] {
  const resultado: { item: EventoEnCalendario; carril: number; carriles: number }[] = [];
  let grupo: { item: EventoEnCalendario; carril: number }[] = [];
  let finGrupo = -1;
  const cerrarGrupo = () => {
    const carriles = Math.max(1, ...grupo.map((g) => g.carril + 1));
    for (const g of grupo) resultado.push({ ...g, carriles });
    grupo = [];
  };

  for (const item of eventos) {
    if (item.inicioMin >= finGrupo && grupo.length > 0) cerrarGrupo();
    const ocupados = new Set(grupo.filter((g) => g.item.finMin > item.inicioMin).map((g) => g.carril));
    let carril = 0;
    while (ocupados.has(carril)) carril++;
    grupo.push({ item, carril });
    finGrupo = Math.max(finGrupo, item.finMin);
  }
  if (grupo.length > 0) cerrarGrupo();
  return resultado;
}

function mayusculaInicial(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

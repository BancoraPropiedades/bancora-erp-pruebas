import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../config/env.schema';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
/** Google Tasks (2026-11-17): permiso sumado a la misma conexión. Las conexiones anteriores no lo tienen hasta reconectar. */
export const SCOPE_TASKS = 'https://www.googleapis.com/auth/tasks';
const SCOPE = `openid email https://www.googleapis.com/auth/calendar.events ${SCOPE_TASKS}`;

export interface TokensGoogle {
  accessToken: string;
  refreshToken: string | null;
  email: string;
  scope: string;
}

export interface EventoGoogleCalendarInput {
  titulo: string;
  descripcion?: string;
  ubicacion?: string;
  /** Evento de todo el día (Tarea, sin hora concreta) — YYYY-MM-DD. */
  fechaSolo?: string;
  /** Evento con hora concreta (EventoAgenda) — ISO 8601 con offset/Z. */
  inicio?: string;
  fin?: string;
  /** Estado del evento en Google (`status`). Omitido = Google deja `confirmed`. */
  estadoGoogle?: 'confirmed' | 'tentative';
  /** Color de evento de Google (`colorId`: "10" Albahaca/verde, "11" Tomate/rojo). */
  colorId?: string;
  /**
   * Avisos emergentes, en minutos antes del inicio (en un evento de todo el
   * día, antes de las 00:00 de ese día). `[]` = sin avisos. Omitido = no se
   * tocan los avisos que ya tenga el evento.
   */
  recordatorios?: number[];
}

/** Marca privada que Bancora pone en cada evento que crea — así la importación Google → Bancora nunca lo trae de vuelta como si fuera nuevo. */
const MARCA_BANCORA = 'bancora';

/** Evento tal como lo devuelve `events.list` (solo los campos que usa la importación). */
export interface EventoGoogleRemoto {
  id: string;
  status: 'confirmed' | 'tentative' | 'cancelled';
  titulo: string | null;
  descripcion: string | null;
  /** Presente si el evento es de hora concreta. */
  inicio: string | null;
  fin: string | null;
  /** Presente si el evento es de todo el día (YYYY-MM-DD; `fechaFin` es exclusiva). */
  fechaInicio: string | null;
  fechaFin: string | null;
  creadoPorBancora: boolean;
}

/** `updatedMin` demasiado viejo (Google solo guarda borrados unas semanas) — hay que releer la ventana completa. */
export class SincronizacionVencidaError extends Error {}

/**
 * Cliente REST de Google OAuth2 + Calendar API v3 sobre `fetch` global —
 * sin el SDK `googleapis` (pesado), mismo criterio de dependencias mínimas
 * que `AnthropicService`/`GeminiService` (docs/01_SYSTEM_ARCHITECTURE.md
 * §2.5). No conoce Prisma ni `Usuario` — solo habla HTTP con Google, la
 * persistencia de la conexión vive en `GoogleCalendarConexionesService`
 * (dominio Plataforma).
 */
@Injectable()
export class GoogleCalendarApiService {
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;

  constructor(config: ConfigService<EnvConfig, true>) {
    this.clientId = config.get('GOOGLE_CALENDAR_CLIENT_ID', { infer: true });
    this.clientSecret = config.get('GOOGLE_CALENDAR_CLIENT_SECRET', { infer: true });
    this.redirectUri = `${config.get('API_PUBLIC_URL', { infer: true })}/integraciones/google-calendar/callback`;
  }

  /** `true` solo si esta instalación cargó un Client ID/Secret propio — sin esto, la integración queda deshabilitada (no es un error, es "todavía no configurada"). */
  estaConfigurado(): boolean {
    return Boolean(this.clientId && this.clientSecret);
  }

  private exigirConfigurado(): void {
    if (!this.estaConfigurado()) {
      throw new ServiceUnavailableException(
        'La integración con Google Calendar no está configurada en este servidor (falta GOOGLE_CALENDAR_CLIENT_ID/SECRET).',
      );
    }
  }

  construirUrlAutorizacion(state: string): string {
    this.exigirConfigurado();
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: SCOPE,
      access_type: 'offline',
      // Fuerza a Google a devolver refresh_token también en una
      // reconexión (por defecto solo viaja en la primera autorización).
      prompt: 'consent',
      state,
    });
    return `${AUTH_URL}?${params.toString()}`;
  }

  async intercambiarCodigo(code: string): Promise<TokensGoogle> {
    this.exigirConfigurado();
    return this.pedirTokens({
      code,
      client_id: this.clientId,
      client_secret: this.clientSecret,
      redirect_uri: this.redirectUri,
      grant_type: 'authorization_code',
    });
  }

  async refrescarToken(refreshToken: string): Promise<{ accessToken: string }> {
    this.exigirConfigurado();
    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    if (!response.ok) throw new BadGatewayException('No se pudo renovar el acceso a Google Calendar.');
    const data = (await response.json()) as { access_token: string };
    return { accessToken: data.access_token };
  }

  private async pedirTokens(body: Record<string, string>): Promise<TokensGoogle> {
    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body),
    });
    if (!response.ok) throw new BadGatewayException('Google rechazó la autorización. Intentá conectar de nuevo.');
    const data = (await response.json()) as { access_token: string; refresh_token?: string; id_token?: string; scope: string };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      email: data.id_token ? extraerEmailDeIdToken(data.id_token) : '',
      scope: data.scope,
    };
  }

  async crearEvento(accessToken: string, evento: EventoGoogleCalendarInput): Promise<string> {
    const data = await this.llamarEventos(accessToken, 'POST', EVENTS_URL, evento);
    return data.id as string;
  }

  async actualizarEvento(accessToken: string, googleEventId: string, evento: EventoGoogleCalendarInput): Promise<void> {
    await this.llamarEventos(accessToken, 'PATCH', `${EVENTS_URL}/${googleEventId}`, evento);
  }

  /** Cambia solo los avisos de un evento (para completar los creados antes de 2026-11-12). */
  async actualizarAvisos(accessToken: string, googleEventId: string, recordatorios: number[]): Promise<void> {
    const response = await fetch(`${EVENTS_URL}/${googleEventId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ reminders: mapearAvisos(recordatorios) }),
    });
    // El usuario pudo haber borrado el evento a mano: no hay avisos que poner.
    if (!response.ok && response.status !== 404 && response.status !== 410) {
      throw new BadGatewayException('No se pudieron actualizar los avisos del evento en Google Calendar.');
    }
  }

  async eliminarEvento(accessToken: string, googleEventId: string): Promise<void> {
    const response = await fetch(`${EVENTS_URL}/${googleEventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    // 404/410: el evento ya no existe del lado de Google (por ejemplo, el
    // usuario lo borró a mano) — no es un error para nuestro propósito,
    // el resultado deseado (que no exista) ya se cumple.
    if (!response.ok && response.status !== 404 && response.status !== 410) {
      throw new BadGatewayException('No se pudo eliminar el evento en Google Calendar.');
    }
  }

  /**
   * Cambios del calendario principal dentro de `[timeMin, timeMax]`. Con
   * `updatedMin` trae solo lo modificado desde entonces — incluidos los
   * borrados (`status: 'cancelled'`), que Google siempre devuelve junto a
   * `updatedMin`. Recurrentes expandidos en instancias (`singleEvents`).
   */
  async listarCambios(
    accessToken: string,
    rango: { timeMin: string; timeMax: string; updatedMin?: string },
  ): Promise<EventoGoogleRemoto[]> {
    const eventos: EventoGoogleRemoto[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        singleEvents: 'true',
        showDeleted: 'true',
        maxResults: '2500',
        timeMin: rango.timeMin,
        timeMax: rango.timeMax,
      });
      if (rango.updatedMin) params.set('updatedMin', rango.updatedMin);
      if (pageToken) params.set('pageToken', pageToken);

      const response = await fetch(`${EVENTS_URL}?${params.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (response.status === 410) throw new SincronizacionVencidaError();
      if (!response.ok) throw new BadGatewayException('No se pudieron leer los eventos de Google Calendar.');

      const data = (await response.json()) as { items?: EventoGoogleCrudo[]; nextPageToken?: string };
      for (const item of data.items ?? []) eventos.push(normalizarEvento(item));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return eventos;
  }

  private async llamarEventos(
    accessToken: string,
    method: 'POST' | 'PATCH',
    url: string,
    evento: EventoGoogleCalendarInput,
  ): Promise<Record<string, unknown>> {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(mapearEvento(evento)),
    });
    if (!response.ok) throw new BadGatewayException('No se pudo sincronizar el evento con Google Calendar.');
    return (await response.json()) as Record<string, unknown>;
  }
}

function mapearEvento(evento: EventoGoogleCalendarInput): Record<string, unknown> {
  const base: Record<string, unknown> = {
    summary: evento.titulo,
    description: evento.descripcion,
    location: evento.ubicacion,
    status: evento.estadoGoogle,
    colorId: evento.colorId,
    extendedProperties: { private: { [MARCA_BANCORA]: '1' } },
  };
  if (evento.recordatorios) base.reminders = mapearAvisos(evento.recordatorios);
  if (evento.fechaSolo) {
    // En Google la fecha de fin de un evento de todo el día es exclusiva: un solo día = [D, D+1).
    const diaSiguiente = new Date(`${evento.fechaSolo}T00:00:00Z`);
    diaSiguiente.setUTCDate(diaSiguiente.getUTCDate() + 1);
    // `dateTime: null`: en un PATCH, una Tarea que deja de tener hora tiene que perder la que tenía.
    return {
      ...base,
      start: { date: evento.fechaSolo, dateTime: null },
      end: { date: diaSiguiente.toISOString().slice(0, 10), dateTime: null },
    };
  }
  return { ...base, start: { dateTime: evento.inicio, date: null }, end: { dateTime: evento.fin, date: null } };
}

interface EventoGoogleCrudo {
  id: string;
  status?: 'confirmed' | 'tentative' | 'cancelled';
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  extendedProperties?: { private?: Record<string, string> };
}

function normalizarEvento(item: EventoGoogleCrudo): EventoGoogleRemoto {
  return {
    id: item.id,
    status: item.status ?? 'confirmed',
    titulo: item.summary ?? null,
    descripcion: item.description ?? null,
    inicio: item.start?.dateTime ?? null,
    fin: item.end?.dateTime ?? null,
    fechaInicio: item.start?.date ?? null,
    fechaFin: item.end?.date ?? null,
    creadoPorBancora: item.extendedProperties?.private?.[MARCA_BANCORA] === '1',
  };
}

/** Avisos propios (sin los predeterminados del calendario): emergentes, que son los que llegan al celular. */
function mapearAvisos(minutos: number[]) {
  return { useDefault: false, overrides: minutos.map((m) => ({ method: 'popup', minutes: m })) };
}

/** Decodifica el payload de un JWT `id_token` sin verificar firma — viene directo de la respuesta TLS de Google, canal ya confiable; evita sumar una dependencia de JWT solo para leer un email. */
function extraerEmailDeIdToken(idToken: string): string {
  const payload = idToken.split('.')[1];
  if (!payload) return '';
  const json = Buffer.from(payload, 'base64url').toString('utf8');
  const data = JSON.parse(json) as { email?: string };
  return data.email ?? '';
}

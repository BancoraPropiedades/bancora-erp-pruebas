import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../config/env.schema';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const SCOPE = 'openid email https://www.googleapis.com/auth/calendar.events';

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
}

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
  };
  if (evento.fechaSolo) {
    return { ...base, start: { date: evento.fechaSolo }, end: { date: evento.fechaSolo } };
  }
  return { ...base, start: { dateTime: evento.inicio }, end: { dateTime: evento.fin } };
}

/** Decodifica el payload de un JWT `id_token` sin verificar firma — viene directo de la respuesta TLS de Google, canal ya confiable; evita sumar una dependencia de JWT solo para leer un email. */
function extraerEmailDeIdToken(idToken: string): string {
  const payload = idToken.split('.')[1];
  if (!payload) return '';
  const json = Buffer.from(payload, 'base64url').toString('utf8');
  const data = JSON.parse(json) as { email?: string };
  return data.email ?? '';
}

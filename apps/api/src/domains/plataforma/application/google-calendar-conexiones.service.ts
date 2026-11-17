import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { SecretCipherService } from '@infrastructure/crypto/secret-cipher.service';
import { GoogleCalendarApiService, SCOPE_TASKS } from '@infrastructure/google-calendar/google-calendar-api.service';
import type { EnvConfig } from '@infrastructure/config/env.schema';
import { firmarState, nonceCoincide, verificarState } from '../domain/google-calendar-state';

/**
 * Caso de uso: conexión de un Usuario con su propio Google Calendar
 * (2026-09-22, BYOK a nivel app — ver comentario en env.schema.ts). Dueño
 * de `GoogleCalendarConexion`; `GoogleCalendarSyncService` (dominio
 * Productividad) consume `obtenerAccessTokenValido` para sincronizar
 * Tareas/Eventos de Agenda, nunca lee la tabla directo.
 */
@Injectable()
export class GoogleCalendarConexionesService {
  private readonly logger = new Logger(GoogleCalendarConexionesService.name);
  private readonly secretoState: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: SecretCipherService,
    private readonly googleApi: GoogleCalendarApiService,
    private readonly audit: AuditService,
    config: ConfigService<EnvConfig, true>,
  ) {
    this.secretoState = config.get('TOKEN_ENCRYPTION_KEY', { infer: true });
  }

  /**
   * URL de autorización de Google a la que redirigir al navegador (`GET conectar`)
   * y el nonce que el controller guarda en una cookie de ese navegador.
   */
  iniciarConexion(usuarioId: string): { url: string; nonce: string } {
    const { state, nonce } = firmarState(this.secretoState, usuarioId);
    return { url: this.googleApi.construirUrlAutorizacion(state), nonce };
  }

  /**
   * Callback de Google: el usuario sale del `state` firmado (no de la sesión,
   * que puede haber vencido mientras elegía su cuenta) y el nonce de la cookie
   * prueba que lo completa el mismo navegador que inició el flujo.
   */
  async completarConexion(code: string | undefined, state: string | undefined, nonceCookie: string | undefined): Promise<void> {
    const verificado = verificarState(this.secretoState, state);
    if (!verificado || !nonceCoincide(verificado.nonce, nonceCookie)) {
      throw new BadRequestException('El enlace de autorización de Google venció o no es válido — probá conectar de nuevo.');
    }
    const { usuarioId } = verificado;
    if (!code) {
      throw new BadRequestException('Google no devolvió un código de autorización.');
    }

    const tokens = await this.googleApi.intercambiarCodigo(code);
    if (!tokens.refreshToken) {
      // No debería pasar (pedimos access_type=offline + prompt=consent),
      // pero si Google no lo manda no hay nada persistible — mejor un
      // error claro que guardar una conexión que va a fallar en la
      // primera sincronización.
      throw new BadRequestException('Google no otorgó permiso permanente — probá conectar de nuevo.');
    }

    await this.prisma.googleCalendarConexion.upsert({
      where: { usuarioId },
      create: {
        usuarioId,
        googleEmail: tokens.email,
        refreshTokenCifrado: this.cipher.cifrar(tokens.refreshToken),
        scope: tokens.scope,
      },
      update: {
        googleEmail: tokens.email,
        refreshTokenCifrado: this.cipher.cifrar(tokens.refreshToken),
        scope: tokens.scope,
      },
    });
    this.audit.record({
      actorId: usuarioId,
      actorType: 'user',
      action: 'google_calendar.conectado',
      entityType: 'GoogleCalendarConexion',
      entityId: usuarioId,
      after: { googleEmail: tokens.email },
      occurredAt: new Date(),
    });
  }

  async desconectar(usuarioId: string): Promise<void> {
    await this.prisma.googleCalendarConexion.deleteMany({ where: { usuarioId } });
    // Google Tasks: sin conexión los vínculos no sirven; al reconectar se arma la lista de nuevo.
    await this.prisma.googleTaskVinculo.deleteMany({ where: { usuarioId } });
    // Los eventos ya creados en el Google Calendar del usuario quedan
    // como están — desconectar no los borra, solo corta la sincronización
    // futura (mismo criterio que "un usuario sin conexión no sincroniza").
    this.audit.record({
      actorId: usuarioId,
      actorType: 'user',
      action: 'google_calendar.desconectado',
      entityType: 'GoogleCalendarConexion',
      entityId: usuarioId,
      occurredAt: new Date(),
    });
  }

  async obtenerEstado(usuarioId: string): Promise<{ conectado: boolean; googleEmail: string | null; googleTasks: boolean }> {
    const conexion = await this.prisma.googleCalendarConexion.findUnique({ where: { usuarioId } });
    // Las conexiones anteriores al 2026-11-17 no tienen el permiso de Google Tasks hasta reconectar.
    return { conectado: Boolean(conexion), googleEmail: conexion?.googleEmail ?? null, googleTasks: Boolean(conexion?.scope.includes(SCOPE_TASKS)) };
  }

  /**
   * Usado por `GoogleCalendarSyncService`: `null` si el Usuario no conectó
   * su Google (no es un error, es el caso normal de la mayoría). Si el
   * refresh falla (ej. el usuario revocó el acceso desde su cuenta de
   * Google), se limpia la conexión rota en vez de seguir fallando cada vez.
   */
  async obtenerAccessTokenValido(usuarioId: string): Promise<string | null> {
    const conexion = await this.prisma.googleCalendarConexion.findUnique({ where: { usuarioId } });
    if (!conexion) return null;

    try {
      const refreshToken = this.cipher.descifrar(conexion.refreshTokenCifrado);
      const { accessToken } = await this.googleApi.refrescarToken(refreshToken);
      return accessToken;
    } catch (error) {
      this.logger.warn(`No se pudo renovar el acceso a Google Calendar del usuario ${usuarioId} — se limpia la conexión.`, error);
      await this.prisma.googleCalendarConexion.deleteMany({ where: { usuarioId } });
      return null;
    }
  }
}

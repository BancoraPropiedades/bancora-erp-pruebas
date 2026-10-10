import { Controller, Get, Post, Query, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import {
  GOOGLE_OAUTH_NONCE_COOKIE,
  googleOAuthNonceCookieOptions,
} from '@infrastructure/auth/cookies.const';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { VIGENCIA_STATE_MS } from '../domain/google-calendar-state';
import type { EnvConfig } from '@infrastructure/config/env.schema';
import { GoogleCalendarConexionesService } from '../application/google-calendar-conexiones.service';

/**
 * Cada quien conecta o desconecta únicamente su propia cuenta de Google,
 * sin `@Roles()` extra. Todo requiere sesión (guard global) salvo el
 * `callback`: Google vuelve minutos después y para entonces el access token
 * de la sesión puede haber vencido (401 en producción, 2026-10-08). El
 * callback toma el usuario del `state` firmado y exige la cookie de nonce
 * que `conectar` dejó en ese mismo navegador.
 *
 * `conectar`/`callback` son navegaciones de nivel superior del navegador,
 * no llamadas `fetch` — por eso responden con un 302 en vez de JSON.
 */
@Controller('integraciones/google-calendar')
export class GoogleCalendarController {
  constructor(
    private readonly conexiones: GoogleCalendarConexionesService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  @Get('conectar')
  conectar(@CurrentUserId() usuarioId: string, @Res() res: Response) {
    const { url, nonce } = this.conexiones.iniciarConexion(usuarioId);
    res.cookie(GOOGLE_OAUTH_NONCE_COOKIE, nonce, googleOAuthNonceCookieOptions(VIGENCIA_STATE_MS));
    res.redirect(url);
  }

  @Public()
  @Get('callback')
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const webUrl = this.config.get('WEB_URL', { infer: true });
    const nonceCookie = (req.cookies as Record<string, string | undefined>)[GOOGLE_OAUTH_NONCE_COOKIE];
    res.clearCookie(GOOGLE_OAUTH_NONCE_COOKIE, googleOAuthNonceCookieOptions());
    try {
      await this.conexiones.completarConexion(code, state, nonceCookie);
      res.redirect(`${webUrl}/plataforma/mi-cuenta?google=conectado`);
    } catch {
      res.redirect(`${webUrl}/plataforma/mi-cuenta?google=error`);
    }
  }

  @Post('desconectar')
  desconectar(@CurrentUserId() usuarioId: string) {
    return this.conexiones.desconectar(usuarioId);
  }

  @Get('estado')
  obtenerEstado(@CurrentUserId() usuarioId: string) {
    return this.conexiones.obtenerEstado(usuarioId);
  }
}

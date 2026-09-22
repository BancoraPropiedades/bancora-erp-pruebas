import { Controller, Get, Post, Query, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import type { EnvConfig } from '@infrastructure/config/env.schema';
import { GoogleCalendarConexionesService } from '../application/google-calendar-conexiones.service';

/**
 * Requiere sesión real para todo (guard global) — cada quien conecta o
 * desconecta únicamente su propia cuenta de Google, sin `@Roles()` extra.
 *
 * `conectar`/`callback` son navegaciones de nivel superior del navegador
 * (un `<a href>`, y la redirección que Google hace de vuelta), no
 * llamadas `fetch` — por eso responden con un 302 en vez de JSON, y por
 * eso la cookie de sesión `HttpOnly` viaja igual (misma navegación
 * same-site, `SameSite=Lax` la deja pasar en un GET de nivel superior).
 */
@Controller('integraciones/google-calendar')
export class GoogleCalendarController {
  constructor(
    private readonly conexiones: GoogleCalendarConexionesService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  @Get('conectar')
  conectar(@Res() res: Response) {
    res.redirect(this.conexiones.iniciarConexion());
  }

  @Get('callback')
  async callback(
    @CurrentUserId() usuarioId: string,
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Res() res: Response,
  ) {
    const webUrl = this.config.get('WEB_URL', { infer: true });
    try {
      await this.conexiones.completarConexion(usuarioId, code, state);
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

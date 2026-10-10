import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { EnvConfig } from '@infrastructure/config/env.schema';
import { CurrentUser, CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { LoginThrottlerGuard } from '@infrastructure/auth/login-throttler.guard';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  accessTokenCookieOptions,
  parseDurationMs,
  refreshTokenCookieOptions,
} from '@infrastructure/auth/cookies.const';
import { Public } from '@infrastructure/auth/public.decorator';
import type { AuthenticatedUser } from '@infrastructure/auth/types';
import { AuthService } from '../application/auth.service';
import { CambiarPasswordDto } from './dto/cambiar-password.dto';
import { LoginDto } from './dto/login.dto';

/**
 * Único punto de entrada de identidad del sistema (feat/auth-mvp —
 * docs/00_PROJECT_VISION.md §5.1).
 *
 * Hardening (bloqueante 1): el access/refresh token nunca aparece en un
 * body JSON ni en un header legible por JavaScript — viajan exclusivamente
 * como cookies `HttpOnly` (`Set-Cookie` en la respuesta de este
 * controller, leídas por `JwtStrategy`/acá mismo vía `req.cookies`). El
 * body de `login`/`refresh` solo lleva datos de perfil (`usuario`), nunca
 * el token — no hay ningún camino para que el código del cliente lea el
 * JWT, ni por accidente.
 */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  @Public()
  @UseGuards(LoginThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const { tokens, usuario } = await this.auth.login(dto);
    this.setearCookiesDeSesion(res, tokens.accessToken, tokens.refreshToken);
    return { usuario };
  }

  /**
   * El refresh token se lee de su propia cookie HttpOnly — nunca del
   * body. El cliente no tiene (ni necesita tener) el string del refresh
   * token en ningún momento; solo dispara este endpoint y el navegador
   * adjunta la cookie solo.
   */
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;
    if (!refreshToken) {
      throw new UnauthorizedException('No hay una sesión para renovar.');
    }
    const { accessToken } = await this.auth.refresh(refreshToken);
    res.cookie(
      ACCESS_TOKEN_COOKIE,
      accessToken,
      accessTokenCookieOptions(parseDurationMs(this.config.get('JWT_ACCESS_EXPIRES_IN', { infer: true }))),
    );
    return { ok: true };
  }

  /**
   * Limpia ambas cookies de sesión. Ver limitación documentada en
   * `AuthService`: esto es lo único que hace un logout MVP — no revoca el
   * JWT ya emitido del lado del servidor (no hay tabla de sesiones ni
   * lista de revocación todavía, fuera de alcance por instrucción
   * explícita). Si el access token ya viajó a un tercero antes del
   * logout, sigue siendo válido hasta su propio vencimiento.
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(ACCESS_TOKEN_COOKIE, accessTokenCookieOptions(0));
    res.clearCookie(REFRESH_TOKEN_COOKIE, refreshTokenCookieOptions(0));
    return { ok: true };
  }

  /**
   * Resuelve la sesión actual a partir de la cookie — `useSession()` lo
   * llama al montar (y tras un reload) para saber "quién está
   * autenticado" sin necesitar guardar nada en el cliente más que el
   * hecho de haber logueado alguna vez.
   */
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return {
      usuario: {
        id: user.sub,
        nombreCompleto: user.nombreCompleto,
        email: user.email,
        rolAcceso: user.roles[0],
        debeCambiarPassword: user.debeCambiarPassword,
      },
    };
  }

  /** Cambio de la contraseña propia — mismo límite de intentos que el login (verifica una contraseña). */
  @UseGuards(LoginThrottlerGuard)
  @Post('cambiar-password')
  @HttpCode(HttpStatus.OK)
  async cambiarPassword(@CurrentUserId() usuarioId: string, @Body() dto: CambiarPasswordDto) {
    await this.auth.cambiarPassword(usuarioId, dto.passwordActual, dto.passwordNueva);
    return { ok: true };
  }

  private setearCookiesDeSesion(res: Response, accessToken: string, refreshToken: string): void {
    res.cookie(
      ACCESS_TOKEN_COOKIE,
      accessToken,
      accessTokenCookieOptions(parseDurationMs(this.config.get('JWT_ACCESS_EXPIRES_IN', { infer: true }))),
    );
    res.cookie(
      REFRESH_TOKEN_COOKIE,
      refreshToken,
      refreshTokenCookieOptions(parseDurationMs(this.config.get('JWT_REFRESH_EXPIRES_IN', { infer: true }))),
    );
  }
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import type { EnvConfig } from '../config/env.schema';
import { ACCESS_TOKEN_COOKIE } from './cookies.const';
import type { AuthenticatedUser, JwtPayload } from './types';

/**
 * Extrae el access token de la cookie HttpOnly (feat/auth-mvp, hardening).
 * Reemplaza al extractor anterior (`ExtractJwt.fromAuthHeaderAsBearerToken`):
 * ya no hay ningún header `Authorization` — el token nunca es accesible
 * desde JavaScript del cliente, ni siquiera para adjuntarlo a un request.
 */
function extraerDesdeCookie(req: Request): string | null {
  // `req.cookies` viene tipado `any` por `@types/cookie-parser` — se
  // acota acá a la forma real que ese middleware produce (un objeto de
  // strings) en vez de propagar `any` hacia afuera de esta función.
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  return cookies?.[ACCESS_TOKEN_COOKIE] ?? null;
}

/**
 * Estrategia JWT (feat/auth-mvp). Resuelve el Usuario real detrás de cada
 * token en cada request — no confía ciegamente en el claim `roles` del JWT
 * (que pudo firmarse minutos u horas antes): si el rol de acceso cambió o
 * el Usuario fue desactivado desde el login, esto lo refleja de inmediato
 * en vez de esperar a que el access token expire por su cuenta.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService<EnvConfig, true>,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: extraerDesdeCookie,
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_ACCESS_SECRET', { infer: true }),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: payload.sub } });
    if (!usuario || usuario.deletedAt) {
      throw new UnauthorizedException('El Usuario ya no está activo.');
    }
    return {
      sub: usuario.id,
      email: usuario.email,
      roles: [usuario.rolAcceso],
      nombreCompleto: usuario.nombreCompleto,
      debeCambiarPassword: usuario.debeCambiarPassword,
    };
  }
}

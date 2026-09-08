import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { EnvConfig } from '../config/env.schema';
import type { AuthenticatedUser, JwtPayload } from './types';

/**
 * Estrategia JWT sin consulta a base de datos (stateless).
 *
 * Sin una tabla de Usuario todavía (decisión de arquitectura vigente:
 * "persistencia mínima"), la validación se limita a lo que Passport ya
 * garantiza por diseño — firma válida y token no expirado — y el payload
 * decodificado se usa tal cual como usuario autenticado.
 *
 * Cuando exista el dominio Plataforma, este método `validate` es el único
 * lugar que debería cambiar (para resolver el Usuario real, verificar que
 * siga activo, etc.) — el resto del sistema ya consume `AuthenticatedUser`
 * a través de `@CurrentUser()` y no debería tocarse.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService<EnvConfig, true>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_ACCESS_SECRET', { infer: true }),
    });
  }

  validate(payload: JwtPayload): AuthenticatedUser {
    return payload;
  }
}

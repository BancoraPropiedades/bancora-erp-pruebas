import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuditService } from '@infrastructure/audit/audit.service';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import type { EnvConfig } from '@infrastructure/config/env.schema';
import type { JwtPayload } from '@infrastructure/auth/types';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import type { LoginDto } from '../infrastructure/dto/login.dto';

export interface UsuarioPublico {
  id: string;
  nombreCompleto: string;
  email: string;
  rolAcceso: string;
  debeCambiarPassword: boolean;
}

/**
 * Tokens firmados, de uso exclusivo del `AuthController` para setearlos
 * como cookie HttpOnly (feat/auth-mvp, hardening) — este service nunca
 * expone el string del token a nada que no sea ese borde de
 * Infraestructura; en particular nunca queda en un body JSON.
 */
export interface TokensFirmados {
  accessToken: string;
  refreshToken: string;
}

/**
 * Caso de uso: autenticación MVP (feat/auth-mvp — docs/00_PROJECT_VISION.md
 * §5.1). Único mecanismo de identidad del operador: Usuario con contraseña
 * (argon2) → JWT. Deliberadamente sin OAuth/SSO/recuperación de
 * contraseña/MFA — fuera de alcance por instrucción explícita.
 *
 * El mensaje de error ante credenciales inválidas es siempre el mismo
 * ("Credenciales inválidas"), sin importar si falló porque el email no
 * existe, el Usuario está desactivado o la contraseña no coincide — no se
 * le da a quien intenta loguearse información para enumerar cuentas.
 *
 * **Limitación conocida, documentada a propósito**: el logout MVP elimina
 * las credenciales del lado del cliente (el `AuthController` limpia las
 * cookies). La revocación inmediata de un JWT/refresh token ya emitido
 * (ej. invalidar sesiones activas desde otro dispositivo, o al desactivar
 * un Usuario) no forma parte de este MVP — requeriría una lista de
 * revocación o una tabla de sesiones, deliberadamente fuera de alcance
 * (instrucción explícita: "no implementes todavía rotación ni tabla de
 * sesiones"). Un access token robado sigue siendo válido hasta que expira
 * por su cuenta (`JWT_ACCESS_EXPIRES_IN`, corto a propósito); un Usuario
 * desactivado deja de poder generar tokens nuevos y `JwtStrategy.validate()`
 * rechaza sus tokens ya emitidos en el próximo request (sí revalida en
 * cada request — ver ese archivo), pero eso no es lo mismo que una
 * revocación activa del lado del servidor.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvConfig, true>,
    private readonly audit: AuditService,
  ) {}

  async login(dto: LoginDto): Promise<{ tokens: TokensFirmados; usuario: UsuarioPublico }> {
    const usuario = await this.prisma.usuario.findUnique({ where: { email: dto.email } });
    if (!usuario || usuario.deletedAt || !usuario.passwordHash) {
      throw new UnauthorizedException('Credenciales inválidas.');
    }

    const passwordValida = await argon2.verify(usuario.passwordHash, dto.password);
    if (!passwordValida) {
      throw new UnauthorizedException('Credenciales inválidas.');
    }

    const payload: JwtPayload = { sub: usuario.id, email: usuario.email, roles: [usuario.rolAcceso] };
    return {
      tokens: { accessToken: this.jwt.sign(payload), refreshToken: this.firmarRefreshToken(payload) },
      usuario: {
        id: usuario.id,
        nombreCompleto: usuario.nombreCompleto,
        email: usuario.email,
        rolAcceso: usuario.rolAcceso,
        debeCambiarPassword: usuario.debeCambiarPassword,
      },
    };
  }

  /**
   * Emite un access token nuevo a partir de un refresh token vigente
   * (leído de la cookie HttpOnly por el controller — este service no sabe
   * de dónde vino, solo lo verifica). No rota el refresh token (fuera de
   * alcance del MVP) — el mismo refresh token sirve hasta su propio
   * vencimiento (`JWT_REFRESH_EXPIRES_IN`).
   *
   * Vuelve a leer el Usuario en base de datos (no confía en el claim
   * `roles` del refresh token, que puede ser viejo) — mismo criterio que
   * `JwtStrategy.validate()`.
   */
  async refresh(refreshToken: string): Promise<{ accessToken: string }> {
    let payload: JwtPayload;
    try {
      payload = this.jwt.verify<JwtPayload>(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
    } catch {
      throw new UnauthorizedException('La sesión expiró — iniciá sesión nuevamente.');
    }

    const usuario = await this.prisma.usuario.findUnique({ where: { id: payload.sub } });
    if (!usuario || usuario.deletedAt) {
      throw new UnauthorizedException('La sesión expiró — iniciá sesión nuevamente.');
    }

    const nuevoPayload: JwtPayload = { sub: usuario.id, email: usuario.email, roles: [usuario.rolAcceso] };
    return { accessToken: this.jwt.sign(nuevoPayload) };
  }

  /**
   * Cambio de la contraseña propia. Exige la contraseña actual (una sesión
   * robada o un equipo desbloqueado no alcanzan para cambiarla) y guarda
   * solo el hash argon2. Las sesiones ya abiertas en otros dispositivos
   * siguen vigentes hasta que venzan — misma limitación documentada arriba
   * (no hay tabla de sesiones).
   */
  async cambiarPassword(usuarioId: string, passwordActual: string, passwordNueva: string): Promise<void> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario || usuario.deletedAt || !usuario.passwordHash) {
      throw new UnauthorizedException('El Usuario ya no está activo.');
    }
    if (!(await argon2.verify(usuario.passwordHash, passwordActual))) {
      throw new BadRequestException('La contraseña actual no es correcta.');
    }
    if (passwordNueva === passwordActual) {
      throw new BadRequestException('La contraseña nueva tiene que ser distinta de la actual.');
    }
    await this.prisma.usuario.update({ where: { id: usuarioId }, data: { passwordHash: await argon2.hash(passwordNueva), debeCambiarPassword: false } });
    this.audit.record({
      actorId: usuarioId,
      actorType: 'user',
      action: 'usuario.password_cambiada',
      entityType: 'Usuario',
      entityId: usuarioId,
      occurredAt: new Date(),
    });
  }

  private firmarRefreshToken(payload: JwtPayload): string {
    return this.jwt.sign(payload, {
      secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', { infer: true }),
    });
  }
}

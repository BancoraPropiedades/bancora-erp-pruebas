import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import type { EnvConfig } from '../config/env.schema';
import { JwtStrategy } from './jwt.strategy';

/**
 * Mecanismo de autenticación preparado, sin caso de uso de login todavía
 * (no hay tabla de Usuario — decisión de arquitectura vigente). Este
 * módulo deja operativos: la firma/verificación de JWT, la estrategia de
 * validación stateless, y la infraestructura que `JwtAuthGuard` y
 * `@CurrentUser()` necesitan. El endpoint de login se agrega junto con el
 * dominio Plataforma.
 */
@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: { expiresIn: config.get('JWT_ACCESS_EXPIRES_IN', { infer: true }) },
      }),
    }),
  ],
  providers: [JwtStrategy],
  exports: [JwtModule, PassportModule],
})
export class AuthModule {}

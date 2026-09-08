import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './env.schema';

/**
 * Módulo de configuración global. Carga y valida las variables de entorno
 * una única vez al arrancar la aplicación (`validate`), y las expone al
 * resto del sistema a través de `ConfigService` — ningún módulo lee
 * `process.env` directamente.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
  ],
})
export class AppConfigModule {}

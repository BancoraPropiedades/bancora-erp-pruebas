import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { LoggerModule } from 'nestjs-pino';
import type { EnvConfig } from '../config/env.schema';

/**
 * Logging técnico estructurado — distinto y no intercambiable con la
 * Auditoría de negocio (docs/01_SYSTEM_ARCHITECTURE.md §14). Este módulo
 * es una herramienta operativa para el equipo que corre el sistema
 * (errores, tiempos de respuesta, eventos técnicos), no un registro de
 * negocio.
 *
 * Cada request recibe un id de correlación (`x-request-id`) que viaja en
 * todos los logs asociados a esa request, para poder rastrear un flujo
 * completo a través de capas.
 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => {
        const isProduction = config.get('NODE_ENV', { infer: true }) === 'production';
        return {
          pinoHttp: {
            level: config.get('LOG_LEVEL', { infer: true }),
            genReqId: (req: { headers: Record<string, string | string[] | undefined> }) =>
              req.headers['x-request-id'] ?? randomUUID(),
            transport: isProduction
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: {
                    colorize: true,
                    singleLine: true,
                    translateTime: 'HH:MM:ss',
                  },
                },
            redact: ['req.headers.authorization', 'req.headers.cookie'],
          },
        };
      },
    }),
  ],
  exports: [LoggerModule],
})
export class LoggingModule {}

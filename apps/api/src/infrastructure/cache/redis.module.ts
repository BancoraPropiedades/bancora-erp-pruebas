import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import type { EnvConfig } from '../config/env.schema';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

const logger = new Logger('RedisModule');

/**
 * Cliente Redis compartido — hoy sin ningún uso real más allá de
 * `GET /health` (Etapa 0 del roadmap de deploy: no hay caché ni colas
 * todavía). Es la base natural para procesos en segundo plano cuando se
 * necesiten (docs/01_SYSTEM_ARCHITECTURE.md §13), sin agregar esa
 * capacidad todavía por estar fuera del alcance de esta entrega.
 *
 * `ioredis` reintenta solo en segundo plano cuando no puede conectar, pero
 * un cliente `EventEmitter` sin listener de `'error'` hace que Node tire
 * abajo el proceso entero en el primer error — así que Redis "no
 * provisionado" (el plan de deploy dice que no se provisiona hasta que
 * haya un uso real, ver Etapa 8) no puede tumbar la API. El health check
 * (`health.controller.ts`) ya trata a Redis como no bloqueante.
 */
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>): Redis | null => {
        // Sin REDIS_HOST no hay cliente: evita reintentos infinitos y un
        // warning cada 10 s en los logs de producción, donde Redis no se provisiona.
        const host = config.get('REDIS_HOST', { infer: true });
        if (!host) return null;
        const client = new Redis({
          host,
          port: config.get('REDIS_PORT', { infer: true }),
          password: config.get('REDIS_PASSWORD', { infer: true }),
          lazyConnect: false,
          retryStrategy: (times) => Math.min(times * 500, 10_000),
        });
        client.on('error', (error) => logger.warn(`Redis no disponible: ${error.message}`));
        return client;
      },
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}

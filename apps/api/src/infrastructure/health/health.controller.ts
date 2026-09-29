import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import type Redis from 'ioredis';
import { Public } from '../auth/public.decorator';
import { REDIS_CLIENT } from '../cache/redis.module';
import { PrismaService } from '../persistence/prisma.service';

interface HealthReport {
  status: 'ok';
  timestamp: string;
  dependencies: {
    database: 'ok';
    redis: 'ok' | 'unavailable' | 'disabled';
  };
}

/**
 * Endpoint de salud para orquestación (Docker, balanceadores) y para
 * verificar de punta a punta que la infraestructura base está conectada.
 * Público por diseño: no expone información de negocio.
 *
 * PostgreSQL es la única dependencia que hace fallar este check — es la
 * única de la que la API depende de verdad hoy. Redis está provisionado
 * pero sin ningún uso real todavía (roadmap de deploy, Etapa 0/8: no se
 * provisiona en producción hasta que haya una razón real) — se reporta
 * como informativo, nunca tumba el health check.
 */
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis | null,
  ) {}

  @Public()
  @Get()
  async check(): Promise<HealthReport> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      throw new ServiceUnavailableException('La base de datos no responde', { cause: error });
    }

    let redisStatus: 'ok' | 'unavailable' | 'disabled' = this.redis ? 'unavailable' : 'disabled';
    try {
      if (this.redis) {
        await this.redis.ping();
        redisStatus = 'ok';
      }
    } catch {
      // No bloqueante — ver comentario de clase.
    }

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      dependencies: { database: 'ok', redis: redisStatus },
    };
  }
}

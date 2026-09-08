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
    redis: 'ok';
  };
}

/**
 * Endpoint de salud para orquestación (Docker, balanceadores) y para
 * verificar de punta a punta que la infraestructura base (PostgreSQL,
 * Redis) está correctamente conectada. Público por diseño: no expone
 * información de negocio.
 */
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  @Public()
  @Get()
  async check(): Promise<HealthReport> {
    try {
       
      await this.prisma.$queryRaw`SELECT 1`;
      await this.redis.ping();
    } catch (error) {
      throw new ServiceUnavailableException('Una dependencia de infraestructura no responde', {
        cause: error,
      });
    }

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      dependencies: { database: 'ok', redis: 'ok' },
    };
  }
}

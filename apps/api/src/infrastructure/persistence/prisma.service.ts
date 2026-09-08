import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Cliente de Prisma como provider de Nest, con conexión/desconexión
 * atadas al ciclo de vida del módulo. Sin modelos de negocio todavía
 * (ver prisma/schema.prisma) — existe para que la conexión a PostgreSQL
 * esté probada y disponible desde el día uno.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  // Con el schema todavía sin modelos, el cliente generado tipa estos
  // métodos de forma laxa. Se resuelve solo cuando se agregue el primer
  // modelo de negocio (dominio Plataforma) — no es una excepción a
  // ignorar más adelante, es consecuencia directa de la decisión de
  // "persistencia mínima" vigente.
   
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
   
}

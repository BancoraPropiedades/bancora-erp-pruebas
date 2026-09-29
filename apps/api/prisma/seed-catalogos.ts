/**
 * Seed de PRODUCCIÓN — solo catálogos. Idempotente (upsert por tipo y
 * código): se puede correr en cada deploy sin duplicar ni borrar nada. No
 * crea Usuarios ni datos de negocio — los Usuarios reales se crean con
 * `scripts/crear-usuario.ts`, los datos reales se cargan por la app.
 *
 * Uso: pnpm --filter @bancora/api db:seed:catalogos
 */
import { PrismaClient } from '@prisma/client';
import { sembrarCatalogos } from './catalogos';

const prisma = new PrismaClient();

sembrarCatalogos(prisma)
  .catch((error: unknown) => {
    console.error('[seed:catalogos] Error:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

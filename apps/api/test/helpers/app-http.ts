import {
  ValidationPipe,
  type INestApplication,
  type ModuleMetadata,
  type Provider,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { JwtAuthGuard } from '@infrastructure/auth/jwt-auth.guard';
import { AppConfigModule } from '@infrastructure/config/app-config.module';
import { LoggingModule } from '@infrastructure/logging/logging.module';
import { PrismaModule } from '@infrastructure/persistence/prisma.module';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { RolesGuard } from '@infrastructure/permissions/roles.guard';

/** Contraseña de desarrollo de los Usuarios sembrados por `prisma/seed.ts`. */
export const PASSWORD_DEV = 'bancora-dev-2026';

/**
 * Levanta la pila HTTP real (mismos guards, pipes y filtros que
 * `main.ts`/`app.module.ts`) con solo los módulos de dominio que el test
 * necesita — Etapa 4 (2026-09-24). `overrides` reemplaza providers que
 * hablan con servicios externos (Google, IA) para que un test nunca toque
 * una cuenta real.
 */
export async function crearAppHttp(
  modulos: NonNullable<ModuleMetadata['imports']>,
  overrides: { provide: unknown; useValue: unknown }[] = [],
): Promise<{ app: INestApplication; prisma: PrismaService }> {
  let builder = Test.createTestingModule({
    imports: [AppConfigModule, LoggingModule, PrismaModule, AuditModule, ...modulos],
    providers: [
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      { provide: APP_GUARD, useClass: RolesGuard },
    ] as Provider[],
  });
  for (const { provide, useValue } of overrides) {
    builder = builder.overrideProvider(provide).useValue(useValue);
  }
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication();
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.setGlobalPrefix('api');
  await app.init();

  const prisma = moduleRef.get(PrismaService);
  await prisma.$connect();
  return { app, prisma };
}

export type Navegador = ReturnType<typeof request.agent>;

/** Un "navegador" con sesión iniciada: guarda y reenvía la cookie HttpOnly como `credentials:'include'`. */
export async function sesion(app: INestApplication, email: string): Promise<Navegador> {
  const navegador = request.agent(app.getHttpServer());
  const res = await navegador.post('/api/auth/login').send({ email, password: PASSWORD_DEV });
  if (res.status !== 200)
    throw new Error(`No se pudo iniciar sesión como ${email} (HTTP ${res.status}).`);
  return navegador;
}

/** Sin sesión — para verificar que los endpoints protegidos responden 401. */
export function anonimo(app: INestApplication) {
  return request(app.getHttpServer());
}

/** Usuarios reales del seed: un administrador y dos agentes distintos. */
export async function usuariosSeed(prisma: PrismaService) {
  const admin = await prisma.usuario.findFirst({ where: { rolAcceso: 'administrador' } });
  const agentes = await prisma.usuario.findMany({
    where: { rolAcceso: 'agente' },
    orderBy: { email: 'asc' },
    take: 2,
  });
  if (!admin || agentes.length < 2) {
    throw new Error('El seed no corrió — hacen falta 1 administrador y 2 agentes (pnpm db:seed).');
  }
  return { admin, agente: agentes[0]!, otroAgente: agentes[1]! };
}

import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { AccionAuditoria } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { AppConfigModule } from '@infrastructure/config/app-config.module';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from '@infrastructure/auth/cookies.const';
import { JwtAuthGuard } from '@infrastructure/auth/jwt-auth.guard';
import { LoggingModule } from '@infrastructure/logging/logging.module';
import { PrismaModule } from '@infrastructure/persistence/prisma.module';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { RolesGuard } from '@infrastructure/permissions/roles.guard';
import { FinancieroModule } from '@domains/financiero/financiero.module';

/**
 * Tests de integración HTTP real (Postgres real, docker/docker-compose.yml
 * levantado) — feat/auth-mvp, hardening de transporte de sesión (cookies
 * HttpOnly en vez de Bearer/localStorage). A diferencia de los specs de
 * Financiero Slice 1-3 (que llaman servicios de Aplicación directo), acá
 * hace falta la pila HTTP completa: es la única forma de observar de
 * verdad `JwtAuthGuard`/`RolesGuard` actuando sobre un request, y de
 * verificar que el token viaja como cookie `HttpOnly` y no en el body.
 *
 * Usa `request.agent(...)` (superagent/supertest) para simular "un
 * navegador con sesión": el agent guarda las cookies que el servidor le
 * manda (`Set-Cookie`) y las reenvía solo en los requests siguientes,
 * igual que haría `fetch(..., {credentials:'include'})` desde el browser
 * — nunca lee ni maneja el valor del token, solo lo transporta.
 *
 * Bootstrap deliberadamente acotado (no `AppModule` completo): solo los
 * módulos que Financiero necesita (mismo criterio que
 * `financiero.module.ts` — sin Redis/Storage) más los dos `APP_GUARD`
 * registrados a mano, igual que `app.module.ts` los registra en
 * producción — así el test ejercita el mismo pipeline real de guards.
 *
 * `ACTOR`/usuarios son los reales sembrados por `prisma/seed.ts`
 * (contraseña de desarrollo "bancora-dev-2026") — no se hardcodea ningún
 * UUID ni contraseña inventada.
 */
describe('Auth MVP — login, roles, identidad, cookies (integración HTTP real)', () => {
  const PASSWORD_DEV = 'bancora-dev-2026';

  let app: INestApplication;
  let prisma: PrismaService;
  let adminEmail: string;
  let agenteEmail: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule, LoggingModule, PrismaModule, AuditModule, FinancieroModule],
      providers: [
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    prisma = moduleRef.get(PrismaService);
    await prisma.$connect();

    const admin = await prisma.usuario.findFirst({ where: { rolAcceso: 'administrador' } });
    const agente = await prisma.usuario.findFirst({ where: { rolAcceso: 'agente' } });
    if (!admin || !agente) {
      throw new Error(
        'El seed no corrió — hacen falta Usuarios "administrador" y "agente" (pnpm db:seed).',
      );
    }
    adminEmail = admin.email;
    agenteEmail = agente.email;
  }, 30_000);

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  /** `AuditService.record()` es fire-and-forget — sondea hasta 1s antes de asumir que el registro no llegó. */
  async function esperarAuditoria(entidadTipo: string, entidadId: string, accion: AccionAuditoria) {
    for (let intento = 0; intento < 10; intento++) {
      const encontrada = await prisma.auditoria.findFirst({
        where: { entidadTipo, entidadId, accion },
        orderBy: { ocurridoEn: 'desc' },
      });
      if (encontrada) return encontrada;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return null;
  }

  /** Un "navegador" nuevo: guarda y reenvía cookies automáticamente entre requests, como `credentials:'include'`. */
  function nuevoAgente() {
    return request.agent(app.getHttpServer());
  }

  async function login(
    agente: ReturnType<typeof nuevoAgente>,
    email: string,
    password = PASSWORD_DEV,
  ) {
    return agente.post('/api/auth/login').send({ email, password });
  }

  describe('POST /auth/login', () => {
    it('con credenciales válidas devuelve el Usuario en el body y las credenciales SOLO como cookies HttpOnly', async () => {
      const res = await login(nuevoAgente(), adminEmail);
      expect(res.status).toBe(200);
      expect(res.body.usuario.email).toBe(adminEmail);

      // Hardening — bloqueante 1: el token nunca aparece en el JSON.
      expect(res.body.accessToken).toBeUndefined();
      expect(res.body.refreshToken).toBeUndefined();
      expect(res.body.usuario.passwordHash).toBeUndefined();

      const setCookie = [res.headers['set-cookie']].flat().filter(Boolean) as string[];
      const accessCookie = setCookie.find((c) => c.startsWith(`${ACCESS_TOKEN_COOKIE}=`));
      const refreshCookie = setCookie.find((c) => c.startsWith(`${REFRESH_TOKEN_COOKIE}=`));
      expect(accessCookie).toBeDefined();
      expect(refreshCookie).toBeDefined();
      expect(accessCookie).toMatch(/HttpOnly/i);
      expect(refreshCookie).toMatch(/HttpOnly/i);
      expect(accessCookie).toMatch(/SameSite=Lax/i);
    });

    it('con contraseña incorrecta responde 401 (mensaje genérico, no distingue el motivo)', async () => {
      const res = await login(nuevoAgente(), adminEmail, 'contraseña-incorrecta');
      expect(res.status).toBe(401);
    });

    it('con Usuario inexistente responde 401', async () => {
      const res = await login(nuevoAgente(), 'no-existe@bancorapropiedades.com.ar');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /auth/me', () => {
    it('con sesión (cookie) devuelve el Usuario', async () => {
      const agente = nuevoAgente();
      await login(agente, adminEmail);
      const res = await agente.get('/api/auth/me');
      expect(res.status).toBe(200);
      expect(res.body.usuario.email).toBe(adminEmail);
    });

    it('sin sesión responde 401', async () => {
      const res = await request(app.getHttpServer()).get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });

  describe('Roles — Financiero (primer dominio con enforcement real)', () => {
    it('sin cookie responde 401', async () => {
      const res = await request(app.getHttpServer()).get('/api/financiero/carteras');
      expect(res.status).toBe(401);
    });

    it('con cookie de access token inválida (garbage) responde 401', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/financiero/carteras')
        .set('Cookie', `${ACCESS_TOKEN_COOKIE}=esto-no-es-un-jwt-valido`);
      expect(res.status).toBe(401);
    });

    it('con sesión válida pero rol incorrecto (agente) responde 403', async () => {
      const agente = nuevoAgente();
      await login(agente, agenteEmail);
      const res = await agente.get('/api/financiero/carteras');
      expect(res.status).toBe(403);
    });

    it('con sesión válida y rol permitido (administrador) responde 200', async () => {
      const agente = nuevoAgente();
      await login(agente, adminEmail);
      const res = await agente.get('/api/financiero/carteras');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('Identidad — auditoria.usuarioId viene exclusivamente de la cookie de sesión', () => {
    it('registra el usuarioId de la sesión y no puede ser reemplazado por el cliente (header X-Usuario-Id, body u otro)', async () => {
      const agenteAdmin = nuevoAgente();
      const sesionAdmin = await login(agenteAdmin, adminEmail);
      const adminId = sesionAdmin.body.usuario.id as string;

      const otroUsuario = await prisma.usuario.findFirst({ where: { id: { not: adminId } } });
      expect(otroUsuario).not.toBeNull();

      const res = await agenteAdmin
        .post('/api/financiero/carteras')
        // Vestigio deliberado del mecanismo eliminado (X-Usuario-Id/@ActorId)
        // — probar que ya no tiene ningún efecto es el punto del test.
        .set('X-Usuario-Id', otroUsuario!.id)
        .send({
          ambito: 'EMPRESARIAL',
          tipoCodigo: 'caja',
          monedaCodigo: 'ARS',
          nombre: 'Test auth-mvp — identidad (borrar sin culpa)',
        });

      expect(res.status).toBe(201);
      const carteraId = res.body.id as string;

      try {
        const auditoria = await esperarAuditoria('Cartera', carteraId, 'CREATE');
        expect(auditoria?.usuarioId).toBe(adminId);
        expect(auditoria?.usuarioId).not.toBe(otroUsuario!.id);
      } finally {
        await prisma.cartera.delete({ where: { id: carteraId } });
      }
    });

    it('rechaza un intento de inyectar actorId/responsableId por body (DTO whitelist — forbidNonWhitelisted)', async () => {
      const agente = nuevoAgente();
      await login(agente, adminEmail);
      const res = await agente.post('/api/financiero/carteras').send({
        ambito: 'EMPRESARIAL',
        tipoCodigo: 'caja',
        monedaCodigo: 'ARS',
        nombre: 'No debería crearse',
        actorId: 'cualquier-cosa',
      });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /auth/refresh', () => {
    it('con la cookie de refresh vigente devuelve un access token nuevo (como cookie) y utilizable', async () => {
      const agente = nuevoAgente();
      await login(agente, adminEmail);

      const refresh = await agente.post('/api/auth/refresh');
      expect(refresh.status).toBe(200);
      // El body de refresh tampoco expone el token — mismo criterio que login.
      expect(refresh.body.accessToken).toBeUndefined();
      const setCookie = [refresh.headers['set-cookie']].flat().filter(Boolean) as string[];
      expect(
        setCookie.some((c) => c.startsWith(`${ACCESS_TOKEN_COOKIE}=`) && /HttpOnly/i.test(c)),
      ).toBe(true);

      // El agent ya tiene la cookie nueva — confirmamos que sirve para una llamada protegida.
      const res = await agente.get('/api/financiero/carteras');
      expect(res.status).toBe(200);
    });

    it('sin cookie de refresh responde 401', async () => {
      const res = await request(app.getHttpServer()).post('/api/auth/refresh');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('limpia las cookies de sesión — una llamada protegida posterior responde 401', async () => {
      const agente = nuevoAgente();
      await login(agente, adminEmail);

      const previa = await agente.get('/api/financiero/carteras');
      expect(previa.status).toBe(200);

      const logoutRes = await agente.post('/api/auth/logout');
      expect(logoutRes.status).toBe(200);
      const setCookie = [logoutRes.headers['set-cookie']].flat().filter(Boolean) as string[];
      // `clearCookie` de Express manda un Max-Age=0 (o Expires en el pasado) — el agent ya no debería reenviarla.
      expect(setCookie.some((c) => c.startsWith(`${ACCESS_TOKEN_COOKIE}=`))).toBe(true);
      expect(setCookie.some((c) => c.startsWith(`${REFRESH_TOKEN_COOKIE}=`))).toBe(true);

      const posterior = await agente.get('/api/financiero/carteras');
      expect(posterior.status).toBe(401);
    });
  });

  describe('Límite de intentos de login', () => {
    it('tras 10 intentos por minuto contra la misma cuenta responde 429, sin afectar a otras cuentas', async () => {
      const email = 'fuerza-bruta@bancorapropiedades.com.ar';
      for (let intento = 0; intento < 10; intento++) {
        const res = await login(nuevoAgente(), email, 'incorrecta');
        expect(res.status).toBe(401);
      }
      const bloqueado = await login(nuevoAgente(), email, 'incorrecta');
      expect(bloqueado.status).toBe(429);

      // Otra cuenta desde la misma IP sigue pudiendo entrar.
      const otra = await login(nuevoAgente(), agenteEmail);
      expect(otra.status).toBe(200);
    });
  });

  describe('POST /auth/cambiar-password', () => {
    const PASSWORD_NUEVA = 'otra-clave-de-prueba-2026';

    it('sin sesión responde 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/cambiar-password')
        .send({ passwordActual: PASSWORD_DEV, passwordNueva: PASSWORD_NUEVA });
      expect(res.status).toBe(401);
    });

    it('rechaza una contraseña actual incorrecta o una nueva demasiado corta (400)', async () => {
      const agente = nuevoAgente();
      await login(agente, agenteEmail);

      const actualMal = await agente
        .post('/api/auth/cambiar-password')
        .send({ passwordActual: 'no-es-esta', passwordNueva: PASSWORD_NUEVA });
      expect(actualMal.status).toBe(400);

      const corta = await agente
        .post('/api/auth/cambiar-password')
        .send({ passwordActual: PASSWORD_DEV, passwordNueva: 'corta' });
      expect(corta.status).toBe(400);
    });

    it('con la contraseña actual correcta la cambia: la vieja deja de servir y la nueva entra', async () => {
      const agente = nuevoAgente();
      await login(agente, agenteEmail);
      try {
        const cambio = await agente
          .post('/api/auth/cambiar-password')
          .send({ passwordActual: PASSWORD_DEV, passwordNueva: PASSWORD_NUEVA });
        expect(cambio.status).toBe(200);

        expect((await login(nuevoAgente(), agenteEmail)).status).toBe(401);
        expect((await login(nuevoAgente(), agenteEmail, PASSWORD_NUEVA)).status).toBe(200);
      } finally {
        // Deja el Usuario del seed como estaba para el resto de los tests.
        const restaurar = nuevoAgente();
        const res = await login(restaurar, agenteEmail, PASSWORD_NUEVA);
        if (res.status === 200) {
          await restaurar
            .post('/api/auth/cambiar-password')
            .send({ passwordActual: PASSWORD_NUEVA, passwordNueva: PASSWORD_DEV });
        }
      }
    });
  });
});

import type { INestApplication } from '@nestjs/common';
import { PlataformaModule } from '@domains/plataforma/plataforma.module';
import { GoogleCalendarApiService } from '@infrastructure/google-calendar/google-calendar-api.service';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Conexión con Google Calendar por HTTP real (2026-10-08). En producción el
 * callback respondía 401: Google vuelve minutos después y el access token
 * de la sesión (15 min) ya había vencido. El callback ahora toma el usuario
 * del `state` firmado y exige la cookie de nonce del navegador que inició el
 * flujo. Google se reemplaza por un doble que nunca sale a la red.
 */
describe('Google Calendar — conexión (integración HTTP real)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let agente: Navegador;
  let agenteId: string;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp(
      [PlataformaModule],
      [
        {
          provide: GoogleCalendarApiService,
          useValue: {
            estaConfigurado: () => true,
            construirUrlAutorizacion: (state: string) =>
              `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}`,
            intercambiarCodigo: async () => ({
              accessToken: 'access-de-prueba',
              refreshToken: 'refresh-de-prueba',
              email: 'agente@bancorapropiedades.com.ar',
              scope: 'openid email https://www.googleapis.com/auth/calendar.events',
            }),
          },
        },
      ],
    ));
    const usuarios = await usuariosSeed(prisma);
    agenteId = usuarios.agente.id;
    agente = await sesion(app, usuarios.agente.email);
  }, 30_000);

  afterAll(async () => {
    await prisma.googleCalendarConexion.deleteMany({ where: { usuarioId: agenteId } });
    await prisma.$disconnect();
    await app.close();
  });

  async function iniciar() {
    const res = await agente.get('/api/integraciones/google-calendar/conectar');
    expect(res.status).toBe(302);
    const state = new URL(res.headers.location as string).searchParams.get('state')!;
    const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    const nonceCookie = cookies.find((c) => c.startsWith('bancora_google_oauth='))!;
    expect(nonceCookie).toContain('Path=/api/integraciones/google-calendar');
    expect(nonceCookie).toContain('HttpOnly');
    return { state, nonceCookie: nonceCookie.split(';')[0]! };
  }

  it('conectar exige sesión', async () => {
    expect((await anonimo(app).get('/api/integraciones/google-calendar/conectar')).status).toBe(401);
  });

  it('el callback funciona aunque la sesión haya vencido (solo con la cookie de nonce)', async () => {
    const { state, nonceCookie } = await iniciar();
    // Sin cookies de sesión: simula el access token vencido mientras se elegía la cuenta.
    const res = await anonimo(app)
      .get(`/api/integraciones/google-calendar/callback?code=codigo&state=${encodeURIComponent(state)}`)
      .set('Cookie', nonceCookie);
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('/plataforma/mi-cuenta?google=conectado');

    const estado = await agente.get('/api/integraciones/google-calendar/estado');
    // El token simulado no trae el permiso de Google Tasks (2026-11-17): hace falta reconectar para sumarlo.
    expect(estado.body).toEqual({ conectado: true, googleEmail: 'agente@bancorapropiedades.com.ar', googleTasks: false });
  });

  it('sin la cookie del navegador que inició el flujo, el callback no vincula nada', async () => {
    await prisma.googleCalendarConexion.deleteMany({ where: { usuarioId: agenteId } });
    const { state } = await iniciar();
    const res = await anonimo(app).get(
      `/api/integraciones/google-calendar/callback?code=codigo&state=${encodeURIComponent(state)}`,
    );
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('/plataforma/mi-cuenta?google=error');
    expect(await prisma.googleCalendarConexion.count({ where: { usuarioId: agenteId } })).toBe(0);
  });

  it('un state inventado o de otro flujo se rechaza', async () => {
    const { nonceCookie } = await iniciar();
    const otro = await iniciar();
    const res = await anonimo(app)
      .get(`/api/integraciones/google-calendar/callback?code=codigo&state=${encodeURIComponent(otro.state)}`)
      .set('Cookie', nonceCookie);
    expect(res.headers.location).toContain('google=error');
    const inventado = await anonimo(app)
      .get('/api/integraciones/google-calendar/callback?code=codigo&state=a.b.c.d')
      .set('Cookie', nonceCookie);
    expect(inventado.headers.location).toContain('google=error');
  });
});

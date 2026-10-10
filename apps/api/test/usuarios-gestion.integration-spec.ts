import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PlataformaModule } from '@domains/plataforma/plataforma.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Panel de Usuarios (2026-10-10) por HTTP real: solo el administrador
 * gestiona; la contraseña temporal sirve para entrar y obliga a cambiarla;
 * desactivar corta el acceso; nadie se quita el acceso a sí mismo.
 */
describe('Plataforma — panel de Usuarios (integración HTTP real)', () => {
  const RUN = `test-usr-${Date.now()}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let adminId: string;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([PlataformaModule]));
    const usuarios = await usuariosSeed(prisma);
    adminId = usuarios.admin.id;
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);
  }, 30_000);

  afterAll(async () => {
    await prisma.usuario.deleteMany({ where: { email: { startsWith: RUN } } });
    await prisma.$disconnect();
    await app.close();
  });

  async function alta(sufijo: string, rolAcceso = 'agente') {
    const res = await admin
      .post('/api/usuarios')
      .send({ nombreCompleto: `Prueba ${sufijo}`, email: `${RUN}-${sufijo}@bancora.test`, rolAcceso });
    expect(res.status).toBe(201);
    return res.body as { usuario: { id: string; email: string; debeCambiarPassword: boolean }; passwordTemporal: string };
  }

  async function entrar(email: string, password: string) {
    const navegador = request.agent(app.getHttpServer());
    const res = await navegador.post('/api/auth/login').send({ email, password });
    return { navegador, res };
  }

  it('solo el administrador gestiona; el listado nunca expone hashes', async () => {
    expect((await agente.get('/api/usuarios/gestion')).status).toBe(403);
    expect((await agente.post('/api/usuarios').send({ nombreCompleto: 'X', email: `${RUN}-x@bancora.test`, rolAcceso: 'agente' })).status).toBe(403);
    expect((await anonimo(app).get('/api/usuarios/gestion')).status).toBe(401);

    const lista = await admin.get('/api/usuarios/gestion');
    expect(lista.status).toBe(200);
    expect(JSON.stringify(lista.body)).not.toContain('passwordHash');
  });

  it('el alta devuelve una contraseña temporal que sirve para entrar y obliga a cambiarla', async () => {
    const { usuario, passwordTemporal } = await alta('nuevo');
    expect(usuario.debeCambiarPassword).toBe(true);
    expect(passwordTemporal.length).toBeGreaterThanOrEqual(10);

    const { navegador, res } = await entrar(usuario.email, passwordTemporal);
    expect(res.status).toBe(200);
    expect(res.body.usuario.debeCambiarPassword).toBe(true);
    expect((await navegador.get('/api/auth/me')).body.usuario.debeCambiarPassword).toBe(true);

    const cambio = await navegador
      .post('/api/auth/cambiar-password')
      .send({ passwordActual: passwordTemporal, passwordNueva: 'una-clave-nueva-larga' });
    expect(cambio.status).toBe(200);
    expect((await navegador.get('/api/auth/me')).body.usuario.debeCambiarPassword).toBe(false);
  });

  it('no permite emails repetidos (sin distinguir mayúsculas)', async () => {
    await alta('repetido');
    const res = await admin
      .post('/api/usuarios')
      .send({ nombreCompleto: 'Otra', email: `${RUN}-repetido@bancora.test`.toUpperCase(), rolAcceso: 'agente' });
    expect(res.status).toBe(409);
  });

  it('desactivar corta el acceso (también la sesión abierta) y reactivar lo devuelve', async () => {
    const { usuario, passwordTemporal } = await alta('baja');
    const { navegador } = await entrar(usuario.email, passwordTemporal);
    expect((await navegador.get('/api/auth/me')).status).toBe(200);

    expect((await admin.post(`/api/usuarios/${usuario.id}/desactivar`)).status).toBe(200);
    expect((await navegador.get('/api/auth/me')).status).toBe(401);
    expect((await entrar(usuario.email, passwordTemporal)).res.status).toBe(401);

    expect((await admin.post(`/api/usuarios/${usuario.id}/reactivar`)).status).toBe(200);
    expect((await entrar(usuario.email, passwordTemporal)).res.status).toBe(200);
  });

  it('restablecer genera otra contraseña temporal y la anterior deja de servir', async () => {
    const { usuario, passwordTemporal } = await alta('reset');
    const res = await admin.post(`/api/usuarios/${usuario.id}/restablecer-password`);
    expect(res.status).toBe(200);
    expect(res.body.passwordTemporal).not.toBe(passwordTemporal);
    expect((await entrar(usuario.email, passwordTemporal)).res.status).toBe(401);
    expect((await entrar(usuario.email, res.body.passwordTemporal)).res.status).toBe(200);
  });

  it('un administrador no se desactiva ni se quita el rol a sí mismo', async () => {
    const desactivar = await admin.post(`/api/usuarios/${adminId}/desactivar`);
    expect(desactivar.status).toBe(400);
    expect(desactivar.body.message).toContain('propio usuario');
    const quitarRol = await admin.patch(`/api/usuarios/${adminId}`).send({ rolAcceso: 'agente' });
    expect(quitarRol.status).toBe(400);
  });

  it('cambia nombre y rol de otro usuario y valida el rol', async () => {
    const { usuario } = await alta('editar');
    const res = await admin.patch(`/api/usuarios/${usuario.id}`).send({ nombreCompleto: 'Nombre Nuevo', rolAcceso: 'administracion_contable' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ nombreCompleto: 'Nombre Nuevo', rolAcceso: 'administracion_contable' });
    expect((await admin.patch(`/api/usuarios/${usuario.id}`).send({ rolAcceso: 'superusuario' })).status).toBe(400);
  });
});

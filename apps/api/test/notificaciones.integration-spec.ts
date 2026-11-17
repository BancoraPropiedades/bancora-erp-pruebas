import type { INestApplication } from '@nestjs/common';
import { GoogleCalendarConexionesService } from '@domains/plataforma/application/google-calendar-conexiones.service';
import { inicioDelDiaArgentina } from '@domains/productividad/domain/notificaciones';
import { ProductividadModule } from '@domains/productividad/productividad.module';
import { GoogleCalendarApiService } from '@infrastructure/google-calendar/google-calendar-api.service';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

interface Item {
  id: string;
  tipo: string;
  titulo: string;
  detalle: string;
  nueva: boolean;
}

/**
 * Campana de notificaciones (2026-11-17, punto 2.4 del plan de mejoras), por
 * HTTP real: qué aparece, de quién, y qué cuenta como nuevo.
 */
describe('Productividad — notificaciones (integración HTTP real)', () => {
  const RUN = `TEST-NOTIF-${Date.now()}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let agenteId: string;
  let vistasAntes: Date | null;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp(
      [ProductividadModule],
      [
        { provide: GoogleCalendarConexionesService, useValue: { obtenerAccessTokenValido: async () => null } },
        { provide: GoogleCalendarApiService, useValue: { estaConfigurado: () => false } },
      ],
    ));
    const usuarios = await usuariosSeed(prisma);
    agenteId = usuarios.agente.id;
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);
    vistasAntes = (await prisma.usuario.findUniqueOrThrow({ where: { id: agenteId } })).notificacionesVistasAt;
    await prisma.usuario.update({ where: { id: agenteId }, data: { notificacionesVistasAt: null } });

    const hoy = inicioDelDiaArgentina(new Date());
    const hoyFecha = new Date(`${new Date(hoy.getTime() + 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`);
    const ayer = new Date(hoyFecha.getTime() - 24 * 3600_000);
    const tarea = (titulo: string, extra: object) =>
      prisma.tarea.create({ data: { titulo: `${RUN} ${titulo}`, asignadoAId: agenteId, createdBy: agenteId, ...extra } });
    await tarea('vencida', { fechaVencimiento: ayer });
    await tarea('vence hoy', { fechaVencimiento: hoyFecha });
    await tarea('recordatorio', { recordatorioAt: new Date(hoy.getTime() + 15 * 3600_000) });
    await tarea('completada vencida', { fechaVencimiento: ayer, estado: 'COMPLETADA' });
    const tipoEventoId = (await prisma.catalogoValor.findFirstOrThrow({ where: { codigo: 'visita', catalogoTipo: { codigo: 'tipo_evento_agenda' } } })).id;
    await prisma.eventoAgenda.create({
      data: { titulo: `${RUN} visita`, tipoEventoId, fechaHora: new Date(hoy.getTime() + 20 * 3600_000), agenteAsignadoId: agenteId },
    });
  }, 30_000);

  afterAll(async () => {
    const tareas = await prisma.tarea.findMany({ where: { titulo: { startsWith: RUN } }, select: { id: true } });
    await prisma.auditoria.deleteMany({ where: { entidadId: { in: tareas.map((t) => t.id) } } });
    await prisma.tarea.deleteMany({ where: { titulo: { startsWith: RUN } } });
    await prisma.eventoAgenda.deleteMany({ where: { titulo: { startsWith: RUN } } });
    await prisma.usuario.update({ where: { id: agenteId }, data: { notificacionesVistasAt: vistasAntes } });
    await prisma.$disconnect();
    await app.close();
  });

  const delRun = (items: Item[]) => items.filter((i) => i.titulo.includes(RUN));

  it('sin sesión no hay notificaciones', async () => {
    expect((await anonimo(app).get('/api/notificaciones')).status).toBe(401);
  });

  it('muestra vencidas, de hoy, recordatorios y eventos; no las terminadas ni las de otros', async () => {
    const res = await agente.get('/api/notificaciones');
    expect(res.status).toBe(200);
    const items = delRun(res.body.items as Item[]);
    expect(items.map((i) => [i.tipo, i.titulo.replace(`${RUN} `, '')]).sort()).toEqual(
      [
        ['EVENTO_HOY', 'visita'],
        ['RECORDATORIO', 'recordatorio'],
        ['TAREA_HOY', 'vence hoy'],
        ['TAREA_VENCIDA', 'vencida'],
      ].sort(),
    );
    expect(items.every((i) => i.nueva)).toBe(true);
    // Las tareas que se creó a sí mismo no son "asignaciones".
    expect(items.some((i) => i.tipo === 'TAREA_ASIGNADA')).toBe(false);
    // El administrador no ve las del agente.
    expect(delRun((await admin.get('/api/notificaciones')).body.items as Item[])).toEqual([]);
  });

  it('al abrir la campana deja de haber nuevas; una tarea que asigna otro vuelve a sumar', async () => {
    expect((await agente.post('/api/notificaciones/vistas')).body).toEqual({ noVistas: 0 });
    const vistas = await agente.get('/api/notificaciones');
    expect(vistas.body.noVistas).toBe(0);
    expect(delRun(vistas.body.items as Item[]).every((i) => !i.nueva)).toBe(true);

    await new Promise((r) => setTimeout(r, 20));
    const creada = await admin.post('/api/tareas').send({ titulo: `${RUN} asignada`, asignadoAId: agenteId });
    expect(creada.status).toBe(201);
    const despues = await agente.get('/api/notificaciones');
    const asignada = delRun(despues.body.items as Item[]).find((i) => i.tipo === 'TAREA_ASIGNADA');
    expect(asignada).toMatchObject({ nueva: true, titulo: `${RUN} asignada` });
    expect(asignada!.detalle).toContain('te asignó');
    expect(despues.body.noVistas).toBeGreaterThanOrEqual(1);
    // Lo nuevo va primero.
    expect((despues.body.items as Item[])[0]!.nueva).toBe(true);
  });
});

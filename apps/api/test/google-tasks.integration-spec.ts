import type { INestApplication } from '@nestjs/common';
import { GoogleCalendarConexionesService } from '@domains/plataforma/application/google-calendar-conexiones.service';
import { GoogleTasksSyncService } from '@domains/productividad/application/google-tasks-sync.service';
import { ProductividadModule } from '@domains/productividad/productividad.module';
import { GoogleCalendarApiService, SCOPE_TASKS } from '@infrastructure/google-calendar/google-calendar-api.service';
import {
  GoogleTasksApiService,
  type TareaGoogleInput,
  type TareaGoogleRemota,
} from '@infrastructure/google-calendar/google-tasks-api.service';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { crearAppHttp, usuariosSeed } from './helpers/app-http';

/**
 * Google Tasks (2026-11-17, punto 3.6 del plan de mejoras): ida y vuelta
 * entre las Tareas de Bancora y la lista "Bancora" del Google Tasks del
 * usuario. Base real; Google Tasks es un doble en memoria.
 */
describe('Productividad — Google Tasks (integración)', () => {
  const RUN = `TEST-GTASKS-${Date.now()}`;
  const remotas = new Map<string, TareaGoogleRemota>();
  let reloj = 0;
  let escrituras = 0;
  const marca = () => new Date(Date.UTC(2026, 10, 17, 12, 0, 0, ++reloj)).toISOString();

  /** Lo que haría el usuario desde el celular. */
  function editarEnGoogle(id: string, cambio: Partial<TareaGoogleRemota>) {
    remotas.set(id, { ...remotas.get(id)!, ...cambio, actualizado: marca() });
  }

  const tasksFalso = {
    obtenerOCrearLista: async () => `${RUN}-lista`,
    listarCambios: async () => [...remotas.values()],
    crear: async (_t: string, _l: string, tarea: TareaGoogleInput) => {
      escrituras++;
      const remota: TareaGoogleRemota = { id: `${RUN}-g${remotas.size + 1}`, ...tarea, borrada: false, actualizado: marca() };
      remotas.set(remota.id, remota);
      return remota;
    },
    actualizar: async (_t: string, _l: string, id: string, tarea: TareaGoogleInput) => {
      escrituras++;
      const remota: TareaGoogleRemota = { ...remotas.get(id)!, ...tarea, actualizado: marca() };
      remotas.set(id, remota);
      return remota;
    },
    eliminar: async (_t: string, _l: string, id: string) => {
      escrituras++;
      remotas.set(id, { ...remotas.get(id)!, borrada: true, actualizado: marca() });
    },
  };

  let app: INestApplication;
  let prisma: PrismaService;
  let sync: GoogleTasksSyncService;
  let usuarioId: string;
  let otroId: string;
  let conexionPrevia: boolean;

  const remotaDe = async (tareaId: string) => {
    const v = await prisma.googleTaskVinculo.findUnique({ where: { tareaId } });
    return v ? remotas.get(v.googleTaskId) : undefined;
  };

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp(
      [ProductividadModule],
      [
        { provide: GoogleCalendarConexionesService, useValue: { obtenerAccessTokenValido: async () => 'token-de-prueba' } },
        // Google Calendar no es lo que se prueba acá: no hace nada.
        {
          provide: GoogleCalendarApiService,
          useValue: { estaConfigurado: () => false, crearEvento: async () => `${RUN}-cal`, actualizarEvento: async () => undefined, eliminarEvento: async () => undefined },
        },
        { provide: GoogleTasksApiService, useValue: tasksFalso },
      ],
    ));
    sync = app.get(GoogleTasksSyncService);
    const seed = await usuariosSeed(prisma);
    usuarioId = seed.otroAgente.id;
    otroId = seed.agente.id;

    conexionPrevia = Boolean(await prisma.googleCalendarConexion.findUnique({ where: { usuarioId } }));
    await prisma.googleCalendarConexion.upsert({
      where: { usuarioId },
      create: { usuarioId, googleEmail: `${RUN}@example.com`, refreshTokenCifrado: 'x', scope: `calendar.events ${SCOPE_TASKS}`, exportacionInicialAt: new Date() },
      update: { scope: `calendar.events ${SCOPE_TASKS}`, tasksListaId: null, tasksUltimaSincronizacion: null },
    });
  }, 30_000);

  afterAll(async () => {
    await prisma.googleTaskVinculo.deleteMany({ where: { googleTaskId: { startsWith: RUN } } });
    await prisma.googleCalendarEvento.deleteMany({ where: { googleEventId: { startsWith: RUN } } });
    await prisma.tarea.deleteMany({ where: { titulo: { contains: RUN } } });
    if (conexionPrevia) await prisma.googleCalendarConexion.update({ where: { usuarioId }, data: { tasksListaId: null, tasksUltimaSincronizacion: null } });
    else await prisma.googleCalendarConexion.deleteMany({ where: { usuarioId } });
    await prisma.$disconnect();
    await app.close();
  });

  const ids = { abierta: '', conRecordatorio: '', completadaSinVincular: '', deOtro: '' };

  it('manda las Tareas abiertas del usuario a su lista, y nada más', async () => {
    const crear = (titulo: string, extra: Record<string, unknown> = {}) =>
      prisma.tarea.create({ data: { titulo: `${RUN} ${titulo}`, asignadoAId: usuarioId, ...extra } });
    ids.abierta = (await crear('abierta', { descripcion: 'detalle', fechaVencimiento: new Date('2026-12-01T00:00:00Z') })).id;
    ids.conRecordatorio = (await crear('con recordatorio', { recordatorioAt: new Date('2026-12-02T13:30:00Z') })).id;
    ids.completadaSinVincular = (await crear('ya completada', { estado: 'COMPLETADA' })).id;
    ids.deOtro = (await prisma.tarea.create({ data: { titulo: `${RUN} de otro`, asignadoAId: otroId } })).id;

    const r = await sync.sincronizarUsuario(usuarioId);
    expect(r.activo).toBe(true);

    expect(await remotaDe(ids.abierta)).toMatchObject({ titulo: `${RUN} abierta`, notas: 'detalle', vence: '2026-12-01', completada: false });
    // Google Tasks no guarda hora: va el día y la hora en las notas (13:30 UTC = 10:30 en Argentina).
    expect(await remotaDe(ids.conRecordatorio)).toMatchObject({ vence: '2026-12-02', notas: '⏰ Recordatorio: 10:30 h' });
    expect(await remotaDe(ids.completadaSinVincular)).toBeUndefined();
    expect(await remotaDe(ids.deOtro)).toBeUndefined();
  });

  it('una segunda vuelta sin cambios no escribe nada (sin ecos)', async () => {
    escrituras = 0;
    await sync.sincronizarUsuario(usuarioId);
    expect(escrituras).toBe(0);
  });

  it('lo que se cambia y se tilda en Google vuelve a Bancora', async () => {
    const remota = (await remotaDe(ids.abierta))!;
    editarEnGoogle(remota.id, { titulo: `${RUN} abierta (editada)`, notas: 'otro detalle', vence: '2026-12-05', completada: true });
    await sync.sincronizarUsuario(usuarioId);

    const tarea = await prisma.tarea.findUniqueOrThrow({ where: { id: ids.abierta } });
    expect(tarea).toMatchObject({ titulo: `${RUN} abierta (editada)`, descripcion: 'otro detalle', estado: 'COMPLETADA' });
    expect(tarea.fechaVencimiento?.toISOString().slice(0, 10)).toBe('2026-12-05');
    expect(tarea.completadaAt).not.toBeNull();
  });

  it('destildar en Google algo completado en Bancora lo vuelve a tildar', async () => {
    const remota = (await remotaDe(ids.abierta))!;
    editarEnGoogle(remota.id, { completada: false });
    await sync.sincronizarUsuario(usuarioId);

    expect((await prisma.tarea.findUniqueOrThrow({ where: { id: ids.abierta } })).estado).toBe('COMPLETADA');
    expect((await remotaDe(ids.abierta))?.completada).toBe(true);
  });

  it('una tarea nueva en la lista "Bancora" se crea en Bancora para el usuario', async () => {
    remotas.set(`${RUN}-nueva`, { id: `${RUN}-nueva`, titulo: `${RUN} desde el celular`, notas: null, vence: '2026-12-10', completada: false, borrada: false, actualizado: marca() });
    // Google la guarda mientras se escribe: sin título todavía no cuenta.
    remotas.set(`${RUN}-vacia`, { id: `${RUN}-vacia`, titulo: '', notas: null, vence: null, completada: false, borrada: false, actualizado: marca() });
    await sync.sincronizarUsuario(usuarioId);

    const nueva = await prisma.tarea.findFirstOrThrow({ where: { titulo: `${RUN} desde el celular` } });
    expect(nueva).toMatchObject({ asignadoAId: usuarioId, estado: 'PENDIENTE', createdBy: usuarioId });
    expect(nueva.fechaVencimiento?.toISOString().slice(0, 10)).toBe('2026-12-10');
    expect(await prisma.googleTaskVinculo.findUnique({ where: { usuarioId_googleTaskId: { usuarioId, googleTaskId: `${RUN}-vacia` } } })).toBeNull();
  });

  it('cancelada en Bancora sale de su lista; borrada en Google sigue en Bancora y no vuelve', async () => {
    await prisma.tarea.update({ where: { id: ids.conRecordatorio }, data: { estado: 'CANCELADA' } });
    const nueva = await prisma.tarea.findFirstOrThrow({ where: { titulo: `${RUN} desde el celular` } });
    const remotaNueva = (await remotaDe(nueva.id))!;
    editarEnGoogle(remotaNueva.id, { borrada: true });
    const vinculoRecordatorio = (await prisma.googleTaskVinculo.findUniqueOrThrow({ where: { tareaId: ids.conRecordatorio } })).googleTaskId;

    await sync.sincronizarUsuario(usuarioId);

    expect(remotas.get(vinculoRecordatorio)?.borrada).toBe(true);
    expect(await prisma.googleTaskVinculo.findUnique({ where: { tareaId: ids.conRecordatorio } })).toBeNull();
    // Borrada en Google: la Tarea sigue en Bancora y no se vuelve a crear allá.
    expect((await prisma.tarea.findUniqueOrThrow({ where: { id: nueva.id } })).estado).toBe('PENDIENTE');
    escrituras = 0;
    await prisma.tarea.update({ where: { id: nueva.id }, data: { descripcion: 'cambio posterior' } });
    await sync.sincronizarUsuario(usuarioId);
    expect(escrituras).toBe(0);
    expect([...remotas.values()].filter((r) => r.titulo === `${RUN} desde el celular` && !r.borrada)).toHaveLength(0);
  });
});

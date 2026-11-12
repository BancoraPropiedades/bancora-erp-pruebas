import type { INestApplication } from '@nestjs/common';
import { GoogleCalendarConexionesService } from '@domains/plataforma/application/google-calendar-conexiones.service';
import { ProductividadModule } from '@domains/productividad/productividad.module';
import { GoogleCalendarApiService } from '@infrastructure/google-calendar/google-calendar-api.service';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Etapa 4 (2026-09-24) — Tareas y Agenda por HTTP real: permisos por rol
 * (solo el administrador crea/edita/cancela; el agente avanza sus Tareas),
 * ciclo de estados, vencimientos, y el ciclo de un Evento de Agenda con
 * reprogramación. Google Calendar se reemplaza por un doble que nunca
 * sale a la red — pero registra a quién se intentó sincronizar, para
 * verificar que el sync se dispara con el agente correcto.
 */
describe('Productividad — Tareas y Agenda (integración HTTP real)', () => {
  const RUN = `TEST-PROD-${Date.now()}`;
  const sincronizacionesPedidas: string[] = [];

  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let agenteId: string;
  let otroAgenteId: string;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp(
      [ProductividadModule],
      [
        {
          provide: GoogleCalendarConexionesService,
          useValue: {
            // `null` = "el usuario no conectó Google": el sync se corta ahí, sin red.
            obtenerAccessTokenValido: async (usuarioId: string) => {
              sincronizacionesPedidas.push(usuarioId);
              return null;
            },
            obtenerEstado: async () => ({ conectado: false, googleEmail: null }),
          },
        },
        { provide: GoogleCalendarApiService, useValue: { estaConfigurado: () => false } },
      ],
    ));
    const usuarios = await usuariosSeed(prisma);
    agenteId = usuarios.agente.id;
    otroAgenteId = usuarios.otroAgente.id;
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);
  }, 30_000);

  afterAll(async () => {
    await prisma.tarea.deleteMany({ where: { titulo: { startsWith: RUN } } });
    await prisma.etiquetaTarea.deleteMany({ where: { nombre: { startsWith: RUN } } });
    await prisma.eventoAgenda.deleteMany({ where: { titulo: { startsWith: RUN } } });
    await prisma.$disconnect();
    await app.close();
  });

  async function nuevaTarea(asignadoAId: string, extra: Record<string, unknown> = {}) {
    const res = await admin
      .post('/api/tareas')
      .send({ titulo: `${RUN} tarea`, asignadoAId, ...extra });
    expect(res.status).toBe(201);
    return res.body as { id: string; estado: string; fechaVencimiento: string | null };
  }

  describe('Tareas — permisos', () => {
    it('sin sesión no se ven las Tareas', async () => {
      expect((await anonimo(app).get('/api/tareas')).status).toBe(401);
    });

    it('un agente no puede crear Tareas para otro ni editar las que le asignaron', async () => {
      const paraOtro = await agente
        .post('/api/tareas')
        .send({ titulo: `${RUN} para otro`, asignadoAId: otroAgenteId });
      expect(paraOtro.status).toBe(403);

      const tarea = await nuevaTarea(agenteId);
      const editar = await agente
        .patch(`/api/tareas/${tarea.id}`)
        .send({ titulo: `${RUN} cambiada` });
      expect(editar.status).toBe(403);
    });

    it('un agente crea Tareas para sí, las edita y las cancela, pero no se las pasa a otro (2026-11-12)', async () => {
      const crear = await agente
        .post('/api/tareas')
        .send({ titulo: `${RUN} propia`, asignadoAId: agenteId, recordatorioAt: '2026-12-01T13:00:00.000Z' });
      expect(crear.status).toBe(201);
      expect(crear.body.recordatorioAt).toBe('2026-12-01T13:00:00.000Z');
      const id = crear.body.id as string;

      const editar = await agente.patch(`/api/tareas/${id}`).send({ titulo: `${RUN} propia editada`, recordatorioAt: null });
      expect(editar.status).toBe(200);
      expect(editar.body).toMatchObject({ titulo: `${RUN} propia editada`, recordatorioAt: null });

      expect((await agente.patch(`/api/tareas/${id}`).send({ asignadoAId: otroAgenteId })).status).toBe(403);
      expect((await agente.patch(`/api/tareas/${id}/estado`).send({ estado: 'CANCELADA' })).status).toBe(200);
    });

    it('un recordatorio sin zona horaria se rechaza (400)', async () => {
      const res = await agente
        .post('/api/tareas')
        .send({ titulo: `${RUN} sin zona`, asignadoAId: agenteId, recordatorioAt: 'mañana a las 10' });
      expect(res.status).toBe(400);
    });

    it('el agente asignado inicia y completa su Tarea, pero no puede cancelarla', async () => {
      const tarea = await nuevaTarea(agenteId);

      const cancelar = await agente
        .patch(`/api/tareas/${tarea.id}/estado`)
        .send({ estado: 'CANCELADA' });
      expect(cancelar.status).toBe(403);

      expect(
        (await agente.patch(`/api/tareas/${tarea.id}/estado`).send({ estado: 'EN_PROGRESO' }))
          .status,
      ).toBe(200);
      const completar = await agente
        .patch(`/api/tareas/${tarea.id}/estado`)
        .send({ estado: 'COMPLETADA' });
      expect(completar.status).toBe(200);
      expect(completar.body.completadaAt).not.toBeNull();
    });

    it('un agente no puede tocar la Tarea de otro', async () => {
      const ajena = await nuevaTarea(otroAgenteId);
      const res = await agente
        .patch(`/api/tareas/${ajena.id}/estado`)
        .send({ estado: 'COMPLETADA' });
      expect(res.status).toBe(403);
    });

    it('el administrador cancela y reasigna cualquier Tarea', async () => {
      const tarea = await nuevaTarea(agenteId);
      expect(
        (await admin.patch(`/api/tareas/${tarea.id}`).send({ asignadoAId: otroAgenteId })).status,
      ).toBe(200);
      expect(
        (await admin.patch(`/api/tareas/${tarea.id}/estado`).send({ estado: 'CANCELADA' })).status,
      ).toBe(200);
    });
  });

  describe('Tareas — estados, vencimiento y validaciones', () => {
    it('se puede completar directo desde Pendiente; una vez cerrada no se reabre', async () => {
      const tarea = await nuevaTarea(agenteId);
      expect(
        (await agente.patch(`/api/tareas/${tarea.id}/estado`).send({ estado: 'COMPLETADA' }))
          .status,
      ).toBe(200);
      const reabrir = await admin
        .patch(`/api/tareas/${tarea.id}/estado`)
        .send({ estado: 'PENDIENTE' });
      expect(reabrir.status).toBe(400);
    });

    it('el vencimiento se guarda como fecha exacta y se puede quitar', async () => {
      const tarea = await nuevaTarea(agenteId, { fechaVencimiento: '2026-09-30' });
      expect(tarea.fechaVencimiento?.slice(0, 10)).toBe('2026-09-30');

      const sinFecha = await admin
        .patch(`/api/tareas/${tarea.id}`)
        .send({ fechaVencimiento: null });
      expect(sinFecha.status).toBe(200);
      expect(sinFecha.body.fechaVencimiento).toBeNull();
    });

    it('una Tarea con vencimiento intenta sincronizar con el calendario del agente asignado', async () => {
      sincronizacionesPedidas.length = 0;
      await nuevaTarea(otroAgenteId, { fechaVencimiento: '2026-10-05' });
      expect(sincronizacionesPedidas).toContain(otroAgenteId);
    });

    it('filtra por agente y estado', async () => {
      const tarea = await nuevaTarea(otroAgenteId);
      const res = await agente
        .get('/api/tareas')
        .query({ asignadoAId: otroAgenteId, estado: 'PENDIENTE' });
      expect(res.status).toBe(200);
      expect(res.body.map((t: { id: string }) => t.id)).toContain(tarea.id);
      expect(
        res.body.every(
          (t: { asignadoAId: string; estado: string }) =>
            t.asignadoAId === otroAgenteId && t.estado === 'PENDIENTE',
        ),
      ).toBe(true);
    });

    it('responde 400/404 legibles en vez de 500', async () => {
      const usuarioInexistente = await admin
        .post('/api/tareas')
        .send({ titulo: `${RUN} x`, asignadoAId: '11111111-1111-4111-8111-111111111111' });
      expect(usuarioInexistente.status).toBe(400);
      expect((await admin.get('/api/tareas/no-es-un-id')).status).toBe(400);
      expect((await admin.get('/api/tareas').query({ estado: 'INVENTADO' })).status).toBe(400);
      expect((await admin.get('/api/tareas/11111111-1111-4111-8111-111111111111')).status).toBe(
        404,
      );
    });
  });

  describe('Tareas — archivar y resumen por responsable (2026-11-12)', () => {
    it('solo se archiva una Tarea terminada, y la archiva su asignado', async () => {
      const tarea = await nuevaTarea(agenteId);
      expect((await agente.post(`/api/tareas/${tarea.id}/archivar`)).status).toBe(400);
      expect((await agente.patch(`/api/tareas/${tarea.id}/estado`).send({ estado: 'COMPLETADA' })).status).toBe(200);

      const ajena = await nuevaTarea(otroAgenteId);
      await admin.patch(`/api/tareas/${ajena.id}/estado`).send({ estado: 'COMPLETADA' });
      expect((await agente.post(`/api/tareas/${ajena.id}/archivar`)).status).toBe(403);

      const archivada = await agente.post(`/api/tareas/${tarea.id}/archivar`);
      expect(archivada.status).toBe(200);
      expect(archivada.body.archivadaAt).not.toBeNull();
      const lista = (await agente.get('/api/tareas').query({ asignadoAId: agenteId })).body as { id: string }[];
      expect(lista.some((t) => t.id === tarea.id)).toBe(false);
      const archivo = (await agente.get('/api/tareas').query({ asignadoAId: agenteId, archivadas: 'true' })).body as { id: string }[];
      expect(archivo.some((t) => t.id === tarea.id)).toBe(true);

      expect((await agente.post(`/api/tareas/${tarea.id}/desarchivar`)).body.archivadaAt).toBeNull();
    });

    it('archivar todas las terminadas: el agente solo las suyas', async () => {
      const mia = await nuevaTarea(agenteId);
      await agente.patch(`/api/tareas/${mia.id}/estado`).send({ estado: 'COMPLETADA' });
      const ajena = await nuevaTarea(otroAgenteId);
      await admin.patch(`/api/tareas/${ajena.id}/estado`).send({ estado: 'CANCELADA' });

      const res = await agente.post('/api/tareas/archivar-terminadas').query({ asignadoAId: otroAgenteId });
      expect(res.status).toBe(200);
      const archivadas = await prisma.tarea.findMany({ where: { id: { in: [mia.id, ajena.id] } }, select: { id: true, archivadaAt: true } });
      expect(archivadas.find((t) => t.id === mia.id)?.archivadaAt).not.toBeNull();
      expect(archivadas.find((t) => t.id === ajena.id)?.archivadaAt).toBeNull();
    });

    it('el resumen cuenta también las archivadas; el agente ve solo su fila', async () => {
      const propio = await agente.get('/api/tareas/resumen');
      expect(propio.status).toBe(200);
      expect(propio.body.responsables).toHaveLength(1);
      expect(propio.body.responsables[0]).toMatchObject({ usuarioId: agenteId });
      // Completó (y archivó) al menos una en los tests de arriba, este mes.
      expect(propio.body.responsables[0].completadas).toBeGreaterThanOrEqual(1);

      const equipo = await admin.get('/api/tareas/resumen');
      const ids = (equipo.body.responsables as { usuarioId: string }[]).map((r) => r.usuarioId);
      expect(ids).toEqual(expect.arrayContaining([agenteId, otroAgenteId]));

      expect((await admin.get('/api/tareas/resumen').query({ desde: 'noviembre' })).status).toBe(400);
      expect((await admin.get('/api/tareas/resumen').query({ desde: '2026-11-10', hasta: '2026-11-01' })).status).toBe(400);
    });
  });

  describe('Tareas — etiquetas', () => {
    async function nuevaEtiqueta(nombre: string, color = '#2E7D32') {
      const res = await admin.post('/api/etiquetas-tarea').send({ nombre: `${RUN} ${nombre}`, color, descripcion: 'Prueba' });
      expect(res.status).toBe(201);
      return res.body as { id: string; nombre: string; color: string };
    }

    it('solo el administrador gestiona el catálogo; todos lo leen', async () => {
      expect((await agente.post('/api/etiquetas-tarea').send({ nombre: `${RUN} x`, color: '#000000' })).status).toBe(403);
      const etiqueta = await nuevaEtiqueta('Urgente', '#C62828');
      expect(etiqueta.color).toBe('#c62828');
      expect((await agente.patch(`/api/etiquetas-tarea/${etiqueta.id}`).send({ color: '#000000' })).status).toBe(403);
      expect((await agente.delete(`/api/etiquetas-tarea/${etiqueta.id}`)).status).toBe(403);
      const lista = await agente.get('/api/etiquetas-tarea');
      expect(lista.status).toBe(200);
      expect(lista.body.some((e: { id: string }) => e.id === etiqueta.id)).toBe(true);
    });

    it('valida color y nombres repetidos (sin distinguir mayúsculas)', async () => {
      expect((await admin.post('/api/etiquetas-tarea').send({ nombre: `${RUN} mal`, color: 'rojo' })).status).toBe(400);
      await nuevaEtiqueta('Repetida');
      const repetida = await admin.post('/api/etiquetas-tarea').send({ nombre: `${RUN} REPETIDA`, color: '#000000' });
      expect(repetida.status).toBe(409);
    });

    it('el agente etiqueta sus Tareas pero no las ajenas; se filtra por etiqueta', async () => {
      const alquileres = await nuevaEtiqueta('Alquileres', '#1565C0');
      const ventas = await nuevaEtiqueta('Ventas', '#6A1B9A');
      const propia = await nuevaTarea(agenteId);
      const ajena = await nuevaTarea(otroAgenteId, { etiquetaIds: [ventas.id] });

      const etiquetar = await agente.put(`/api/tareas/${propia.id}/etiquetas`).send({ etiquetaIds: [alquileres.id, ventas.id] });
      expect(etiquetar.status).toBe(200);
      expect(etiquetar.body.etiquetas.map((e: { etiqueta: { nombre: string } }) => e.etiqueta.nombre)).toEqual([alquileres.nombre, ventas.nombre]);
      expect((await agente.put(`/api/tareas/${ajena.id}/etiquetas`).send({ etiquetaIds: [] })).status).toBe(403);

      const filtradas = await agente.get(`/api/tareas?etiquetaIds=${alquileres.id}`);
      const ids = filtradas.body.map((t: { id: string }) => t.id);
      expect(ids).toContain(propia.id);
      expect(ids).not.toContain(ajena.id);
      expect((await agente.get('/api/tareas?etiquetaIds=no-es-uuid')).status).toBe(400);
    });

    it('archivar una etiqueta la oculta de las Tareas y recrearla la restaura', async () => {
      const temporal = await nuevaEtiqueta('Temporal');
      const tarea = await nuevaTarea(agenteId, { etiquetaIds: [temporal.id] });
      expect((await admin.delete(`/api/etiquetas-tarea/${temporal.id}`)).status).toBe(200);

      const sinEtiqueta = await admin.get(`/api/tareas/${tarea.id}`);
      expect(sinEtiqueta.body.etiquetas).toEqual([]);
      expect((await admin.put(`/api/tareas/${tarea.id}/etiquetas`).send({ etiquetaIds: [temporal.id] })).status).toBe(400);
      const catalogo = await admin.get('/api/etiquetas-tarea');
      expect(catalogo.body.some((e: { id: string }) => e.id === temporal.id)).toBe(false);

      const restaurada = await admin.post('/api/etiquetas-tarea').send({ nombre: temporal.nombre, color: '#FF8F00' });
      expect(restaurada.status).toBe(201);
      expect(restaurada.body.id).toBe(temporal.id);
      const deVuelta = await admin.get(`/api/tareas/${tarea.id}`);
      expect(deVuelta.body.etiquetas.map((e: { etiqueta: { id: string } }) => e.etiqueta.id)).toEqual([temporal.id]);
    });
  });

  describe('Agenda de eventos', () => {
    let eventoId: string;

    it('alta de una visita para un agente', async () => {
      const res = await agente.post('/api/eventos-agenda').send({
        tipoEventoCodigo: 'visita',
        titulo: `${RUN} visita`,
        fechaHora: '2026-09-30T10:00:00-03:00',
        duracionMinutos: 60,
        agenteAsignadoId: agenteId,
      });
      expect(res.status).toBe(201);
      expect(res.body.estado).toBe('CONFIRMADO');
      eventoId = res.body.id;
    });

    it('aparece en la agenda personal del agente dentro del rango de fechas', async () => {
      const res = await agente
        .get('/api/eventos-agenda')
        .query({
          agenteAsignadoId: agenteId,
          desde: '2026-09-30T00:00:00-03:00',
          hasta: '2026-09-30T23:59:59-03:00',
        });
      expect(res.body.map((e: { id: string }) => e.id)).toContain(eventoId);
    });

    it('reprogramar deja el original como REPROGRAMADO y crea uno nuevo vigente', async () => {
      const res = await agente
        .post(`/api/eventos-agenda/${eventoId}/reprogramar`)
        .send({ nuevaFechaHora: '2026-10-01T11:00:00-03:00' });
      expect(res.status).toBe(201);
      expect(res.body.id).not.toBe(eventoId);
      expect(res.body.estado).toBe('CONFIRMADO');
      expect(new Date(res.body.fechaHora).toISOString()).toBe('2026-10-01T14:00:00.000Z');

      const original = await agente.get(`/api/eventos-agenda/${eventoId}`);
      expect(original.body.estado).toBe('REPROGRAMADO');
      eventoId = res.body.id;
    });

    it('marcarlo realizado lo cierra: no vuelve a confirmado', async () => {
      const realizado = await agente
        .patch(`/api/eventos-agenda/${eventoId}/estado`)
        .send({ estado: 'REALIZADO', resultadoNotas: 'Le gustó, pide segunda visita' });
      expect(realizado.status).toBe(200);
      expect(realizado.body.resultadoNotas).toBe('Le gustó, pide segunda visita');

      const volver = await agente
        .patch(`/api/eventos-agenda/${eventoId}/estado`)
        .send({ estado: 'CONFIRMADO' });
      expect(volver.status).toBe(400);
    });

    it('un tipo de evento inexistente se rechaza (no 500)', async () => {
      const res = await agente.post('/api/eventos-agenda').send({
        tipoEventoCodigo: 'inventado',
        titulo: `${RUN} x`,
        fechaHora: '2026-09-30T10:00:00-03:00',
        agenteAsignadoId: agenteId,
      });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });
  });
});

import type { INestApplication } from '@nestjs/common';
import { GoogleCalendarConexionesService } from '@domains/plataforma/application/google-calendar-conexiones.service';
import { ProductividadModule } from '@domains/productividad/productividad.module';
import { GoogleCalendarApiService } from '@infrastructure/google-calendar/google-calendar-api.service';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Notas personales estilo Keep (2026-11-12, fase 7 del plan de mejoras) por
 * HTTP real: privadas, texto o lista, fijar/archivar/buscar, historial solo
 * del autor y conversión en Tareas propias.
 */
describe('Productividad — notas personales (integración HTTP real)', () => {
  const RUN = `TEST-NOTAS-${Date.now()}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let agente: Navegador;
  let otro: Navegador;
  let agenteId: string;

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
    agente = await sesion(app, usuarios.agente.email);
    otro = await sesion(app, usuarios.otroAgente.email);
  }, 30_000);

  afterAll(async () => {
    const notas = await prisma.notaPersonal.findMany({ where: { OR: [{ titulo: { startsWith: RUN } }, { contenido: { startsWith: RUN } }] }, select: { id: true } });
    await prisma.revisionTexto.deleteMany({ where: { entidadId: { in: notas.map((n) => n.id) } } });
    await prisma.notaPersonal.deleteMany({ where: { id: { in: notas.map((n) => n.id) } } });
    await prisma.tarea.deleteMany({ where: { titulo: { startsWith: RUN } } });
    await prisma.$disconnect();
    await app.close();
  });

  const crear = (body: object) => agente.post('/api/notas-personales').send(body);

  it('sin sesión no hay notas; vacía se rechaza', async () => {
    expect((await anonimo(app).get('/api/notas-personales')).status).toBe(401);
    expect((await crear({ titulo: '  ', contenido: '' })).status).toBe(400);
  });

  it('son privadas: otro usuario no las ve, no las edita ni ve su historial (404)', async () => {
    const nota = await crear({ titulo: `${RUN} privada`, contenido: 'solo mía', color: 'amarillo' });
    expect(nota.status).toBe(201);
    expect(nota.body).toMatchObject({ color: 'amarillo', fijadaAt: null, archivadaAt: null });
    const deOtro = (await otro.get('/api/notas-personales').query({ q: RUN })).body as { id: string }[];
    expect(deOtro).toHaveLength(0);
    expect((await otro.patch(`/api/notas-personales/${nota.body.id}`).send({ titulo: 'pisada' })).status).toBe(404);
    expect((await otro.get(`/api/notas-personales/${nota.body.id}/versiones`)).status).toBe(404);
    // La ruta pública de versiones no expone las de notas personales.
    expect((await agente.get('/api/revisiones').query({ entidadTipo: 'NOTA_PERSONAL', entidadId: nota.body.id })).status).toBe(403);
  });

  it('cambiar el texto deja la versión anterior; tildar, colorear o fijar no', async () => {
    const lista = await crear({ titulo: `${RUN} súper`, items: [{ texto: 'pan' }, { texto: ' ' }, { texto: 'leche' }] });
    expect(lista.body.items).toEqual([{ texto: 'pan', hecho: false }, { texto: 'leche', hecho: false }]);
    const id = lista.body.id as string;

    await agente.patch(`/api/notas-personales/${id}`).send({ items: [{ texto: 'pan', hecho: true }, { texto: 'leche' }], color: 'verde', fijada: true });
    expect((await agente.get(`/api/notas-personales/${id}/versiones`)).body).toHaveLength(0);

    const editada = await agente.patch(`/api/notas-personales/${id}`).send({ items: [{ texto: 'pan', hecho: true }, { texto: 'leche descremada' }] });
    expect(editada.body.editadaAt).not.toBeNull();
    const versiones = (await agente.get(`/api/notas-personales/${id}/versiones`)).body as { campo: string; valorAnterior: string }[];
    expect(versiones).toEqual([expect.objectContaining({ campo: 'items', valorAnterior: '☑ pan\n☐ leche' })]);

    // Fijadas primero; buscar encuentra también dentro de la lista.
    const encontradas = (await agente.get('/api/notas-personales').query({ q: 'descremada' })).body as { id: string; fijadaAt: string }[];
    expect(encontradas.map((n) => n.id)).toContain(id);
    expect(encontradas.find((n) => n.id === id)?.fijadaAt).toBeTruthy();
  });

  it('archivar la saca de la lista común; borrar la elimina con su historial', async () => {
    const nota = await crear({ contenido: `${RUN} para archivar` });
    const id = nota.body.id as string;
    await agente.patch(`/api/notas-personales/${id}`).send({ archivada: true });
    const comunes = (await agente.get('/api/notas-personales').query({ q: RUN })).body as { id: string }[];
    expect(comunes.some((n) => n.id === id)).toBe(false);
    const archivadas = (await agente.get('/api/notas-personales').query({ q: RUN, archivadas: 'true' })).body as { id: string }[];
    expect(archivadas.map((n) => n.id)).toContain(id);

    await agente.patch(`/api/notas-personales/${id}`).send({ contenido: `${RUN} cambiada` });
    expect((await agente.delete(`/api/notas-personales/${id}`)).status).toBe(204);
    expect(await prisma.revisionTexto.count({ where: { entidadId: id } })).toBe(0);
  });

  it('se convierte en Tarea propia: entera, o un ítem por Tarea (y quedan tildados)', async () => {
    const texto = await crear({ titulo: `${RUN} Llamar al escribano`, contenido: 'Por la firma de Melipal' });
    const una = await agente.post(`/api/notas-personales/${texto.body.id}/convertir-en-tarea`).send({});
    expect(una.status).toBe(201);
    expect(una.body.tareas).toEqual([expect.objectContaining({ titulo: `${RUN} Llamar al escribano` })]);
    const tarea = await prisma.tarea.findUniqueOrThrow({ where: { id: una.body.tareas[0].id } });
    expect(tarea).toMatchObject({ asignadoAId: agenteId, createdBy: agenteId, descripcion: 'Por la firma de Melipal' });

    const lista = await crear({ titulo: `${RUN} pendientes`, items: [{ texto: `${RUN} a` }, { texto: `${RUN} b` }, { texto: `${RUN} c` }] });
    const varias = await agente.post(`/api/notas-personales/${lista.body.id}/convertir-en-tarea`).send({ indices: [0, 2, 9] });
    expect(varias.body.tareas.map((t: { titulo: string }) => t.titulo)).toEqual([`${RUN} a`, `${RUN} c`]);
    const despues = (await agente.get('/api/notas-personales').query({ q: `${RUN} pendientes` })).body[0];
    expect(despues.items.map((i: { hecho: boolean }) => i.hecho)).toEqual([true, false, true]);

    expect((await agente.post(`/api/notas-personales/${texto.body.id}/convertir-en-tarea`).send({ indices: [0] })).status).toBe(400);
  });
});

import type { INestApplication } from '@nestjs/common';
import { ComercialModule } from '@domains/comercial/comercial.module';
import { OperacionInmobiliariaModule } from '@domains/operacion-inmobiliaria/operacion-inmobiliaria.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Fase 5 + 4.1/4.2 del plan de mejoras (2026-11-12), por HTTP real:
 * interacciones con Contactos, edición de lo propio con historial de
 * versiones (interacciones, notas de la bitácora, observaciones de Consultas) y
 * propiedades vinculadas a un Contacto.
 */
describe('Interacciones, edición con historial y propiedades vinculadas (integración HTTP real)', () => {
  const RUN = `TEST-INT-${Date.now()}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let otroAgente: Navegador;
  let agenteId: string;
  let contactoId: string;
  let otroContactoId: string;
  let propiedadId: string;
  let consultaId: string;
  let consultaAjenaId: string;

  const valor = async (tipo: string, codigo: string) =>
    (
      await prisma.catalogoValor.findFirstOrThrow({
        where: { codigo, catalogoTipo: { codigo: tipo } },
      })
    ).id;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([ComercialModule, OperacionInmobiliariaModule]));
    const usuarios = await usuariosSeed(prisma);
    agenteId = usuarios.agente.id;
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);
    otroAgente = await sesion(app, usuarios.otroAgente.email);

    const dni = await valor('tipo_documento', 'DNI');
    const contacto = (sufijo: string) =>
      prisma.contacto.create({
        data: {
          tipoPersona: 'FISICA',
          tipoDocumentoId: dni,
          numeroDocumento: `${RUN}-${sufijo}`,
          nombreCompleto: `${RUN} ${sufijo}`,
        },
      });
    contactoId = (await contacto('ana')).id;
    otroContactoId = (await contacto('beto')).id;
    propiedadId = (
      await prisma.propiedad.create({
        data: {
          tipoPropiedadId: await valor('tipo_propiedad', 'casa'),
          direccionCalle: `${RUN} Calle`,
          direccionAltura: '10',
        },
      })
    ).id;
    await prisma.titularidad.create({
      data: { propiedadId, contactoId, porcentaje: 50, vigenteDesde: new Date('2026-01-01') },
    });

    const [origenId, estadoId] = await Promise.all([
      valor('origen_lead', 'whatsapp'),
      valor('estado_consulta', 'nueva'),
    ]);
    const fecha = new Date('2026-11-10');
    consultaId = (
      await prisma.consulta.create({
        data: {
          contactoId,
          fecha,
          origenId,
          estadoId,
          agenteAsignadoId: agenteId,
          observaciones: 'Busca casa',
          createdBy: agenteId,
        },
      })
    ).id;
    consultaAjenaId = (
      await prisma.consulta.create({
        data: { contactoId: otroContactoId, fecha, origenId, estadoId, agenteAsignadoId: agenteId },
      })
    ).id;
  }, 30_000);

  afterAll(async () => {
    const interacciones = await prisma.interaccion.findMany({
      where: { contactoId: { in: [contactoId, otroContactoId] } },
      select: { id: true },
    });
    const notas = await prisma.propiedadNota.findMany({
      where: { propiedadId },
      select: { id: true },
    });
    await prisma.revisionTexto.deleteMany({
      where: {
        entidadId: {
          in: [
            ...interacciones.map((i) => i.id),
            ...notas.map((n) => n.id),
            consultaId,
            consultaAjenaId,
          ],
        },
      },
    });
    await prisma.interaccion.deleteMany({
      where: { contactoId: { in: [contactoId, otroContactoId] } },
    });
    await prisma.propiedadNota.deleteMany({ where: { propiedadId } });
    await prisma.consulta.deleteMany({ where: { id: { in: [consultaId, consultaAjenaId] } } });
    await prisma.titularidad.deleteMany({ where: { propiedadId } });
    await prisma.propiedad.deleteMany({ where: { id: propiedadId } });
    await prisma.contacto.deleteMany({ where: { numeroDocumento: { startsWith: RUN } } });
    await prisma.$disconnect();
    await app.close();
  });

  describe('Interacciones', () => {
    let interaccionId: string;

    it('sin sesión no se ven', async () => {
      expect((await anonimo(app).get('/api/interacciones').query({ contactoId })).status).toBe(401);
    });

    it('se registra una llamada atada a la Consulta y a la Propiedad, y aparece en la ficha del Contacto', async () => {
      const res = await agente.post('/api/interacciones').send({
        contactoId,
        tipo: 'LLAMADA',
        fecha: '2026-11-10T14:00:00.000Z',
        resumen: '  Quiere visitar el sábado.  ',
        consultaId,
        propiedadId,
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        tipo: 'LLAMADA',
        resumen: 'Quiere visitar el sábado.',
        editadaAt: null,
        autor: { id: agenteId },
      });
      interaccionId = res.body.id;

      const lista = await admin.get('/api/interacciones').query({ contactoId });
      expect(lista.body.map((i: { id: string }) => i.id)).toContain(interaccionId);
      expect((await admin.get('/api/interacciones').query({ consultaId })).body).toHaveLength(1);
    });

    it('una Consulta de otro contacto se rechaza (400), y listar sin filtro también', async () => {
      const res = await agente
        .post('/api/interacciones')
        .send({ contactoId, tipo: 'WHATSAPP', resumen: 'x', consultaId: consultaAjenaId });
      expect(res.status).toBe(400);
      expect((await agente.get('/api/interacciones')).status).toBe(400);
    });

    it('solo el autor la edita (ni otro agente ni el administrador); la versión anterior queda en el historial', async () => {
      expect(
        (await otroAgente.patch(`/api/interacciones/${interaccionId}`).send({ resumen: 'Pisado' }))
          .status,
      ).toBe(403);
      expect(
        (await admin.patch(`/api/interacciones/${interaccionId}`).send({ resumen: 'Pisado' }))
          .status,
      ).toBe(403);

      const editada = await agente
        .patch(`/api/interacciones/${interaccionId}`)
        .send({ resumen: 'Quiere visitar el domingo.', tipo: 'WHATSAPP' });
      expect(editada.status).toBe(200);
      expect(editada.body).toMatchObject({
        resumen: 'Quiere visitar el domingo.',
        tipo: 'WHATSAPP',
      });
      expect(editada.body.editadaAt).not.toBeNull();

      const versiones = await otroAgente
        .get('/api/revisiones')
        .query({ entidadTipo: 'INTERACCION', entidadId: interaccionId });
      expect(versiones.status).toBe(200);
      const porCampo = Object.fromEntries(
        (versiones.body as { campo: string; valorAnterior: string }[]).map((v) => [
          v.campo,
          v.valorAnterior,
        ]),
      );
      expect(porCampo).toMatchObject({ resumen: 'Quiere visitar el sábado.', tipo: 'LLAMADA' });
    });

    it('guardar sin cambios no agrega versiones', async () => {
      const antes = await prisma.revisionTexto.count({ where: { entidadId: interaccionId } });
      await agente
        .patch(`/api/interacciones/${interaccionId}`)
        .send({ resumen: 'Quiere visitar el domingo.' });
      expect(await prisma.revisionTexto.count({ where: { entidadId: interaccionId } })).toBe(antes);
    });
  });

  describe('Bitácora de la Propiedad', () => {
    it('el autor corrige su nota; nadie más puede, y la anterior queda guardada', async () => {
      const nota = await agente
        .post(`/api/propiedades/${propiedadId}/notas`)
        .send({ texto: 'Llaves en la ofcina' });
      expect(nota.status).toBe(201);
      const url = `/api/propiedades/${propiedadId}/notas/${nota.body.id}`;
      expect((await admin.patch(url).send({ texto: 'otra cosa' })).status).toBe(403);

      const editada = await agente.patch(url).send({ texto: 'Llaves en la oficina' });
      expect(editada.status).toBe(200);
      expect(editada.body).toMatchObject({ texto: 'Llaves en la oficina' });
      expect(editada.body.editadaAt).not.toBeNull();
      const versiones = await admin
        .get('/api/revisiones')
        .query({ entidadTipo: 'PROPIEDAD_NOTA', entidadId: nota.body.id });
      expect(versiones.body[0]).toMatchObject({
        campo: 'texto',
        valorAnterior: 'Llaves en la ofcina',
        editadoPor: { id: agenteId },
      });
    });

    it('la nota de un cambio de estado no se edita (400)', async () => {
      const nota = await prisma.propiedadNota.create({
        data: {
          propiedadId,
          tipo: 'CAMBIO_ESTADO',
          texto: 'Se reservó',
          estadoAnterior: 'DISPONIBLE',
          estadoNuevo: 'RESERVADA',
          autorId: agenteId,
        },
      });
      expect(
        (
          await agente
            .patch(`/api/propiedades/${propiedadId}/notas/${nota.id}`)
            .send({ texto: 'otra' })
        ).status,
      ).toBe(400);
    });
  });

  it('cambiar las observaciones de una Consulta guarda las anteriores', async () => {
    expect(
      (
        await agente
          .patch(`/api/consultas/${consultaId}`)
          .send({ observaciones: 'Busca casa con jardín' })
      ).status,
    ).toBe(200);
    const versiones = await agente
      .get('/api/revisiones')
      .query({ entidadTipo: 'CONSULTA', entidadId: consultaId });
    expect(versiones.body[0]).toMatchObject({
      campo: 'observaciones',
      valorAnterior: 'Busca casa',
    });
  });

  it('propiedades vinculadas al Contacto: con el vínculo, la portada y la cantidad de documentos', async () => {
    const res = await agente.get('/api/propiedades/vinculadas').query({ contactoId });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      id: propiedadId,
      cantidadDocumentos: 0,
      portadaId: null,
      vinculos: [{ tipo: 'TITULAR', detalle: 'Titular (50%)' }],
    });
    expect(
      (await agente.get('/api/propiedades/vinculadas').query({ contactoId: otroContactoId })).body,
    ).toEqual([]);
  });
});

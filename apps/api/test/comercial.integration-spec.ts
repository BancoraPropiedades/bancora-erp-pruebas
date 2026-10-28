import type { INestApplication } from '@nestjs/common';
import { ComercialModule } from '@domains/comercial/comercial.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Etapa 4 (2026-09-24) — flujo diario de un agente en Comercial, por HTTP
 * real contra Postgres real: alta, búsqueda, ficha y edición de Contacto;
 * Lead con asignación y ciclo de estados; Consulta vinculada al Lead.
 * Todo lo creado lleva el prefijo del run y se borra en `afterAll`.
 */
describe('Comercial — Contactos, Leads y Consultas (integración HTTP real)', () => {
  const RUN = `TEST-COM-${Date.now()}`;

  let app: INestApplication;
  let prisma: PrismaService;
  let agente: Navegador;
  let agenteId: string;
  let otroAgenteId: string;

  let contactoId: string;
  let leadId: string;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([ComercialModule]));
    const usuarios = await usuariosSeed(prisma);
    agenteId = usuarios.agente.id;
    otroAgenteId = usuarios.otroAgente.id;
    agente = await sesion(app, usuarios.agente.email);
  }, 30_000);

  afterAll(async () => {
    const contactos = await prisma.contacto.findMany({
      where: { numeroDocumento: { startsWith: RUN } },
      select: { id: true },
    });
    const ids = contactos.map((c) => c.id);
    await prisma.consulta.deleteMany({ where: { contactoId: { in: ids } } });
    await prisma.asignacionRol.deleteMany({ where: { contactoId: { in: ids } } });
    await prisma.lead.deleteMany({ where: { contactoId: { in: ids } } });
    await prisma.contacto.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
    await app.close();
  });

  describe('Sin sesión no se lee nada (datos de clientes)', () => {
    it.each([
      '/api/contactos',
      '/api/contactos/11111111-1111-4111-8111-111111111111',
      '/api/leads',
      '/api/consultas',
      '/api/conversaciones?contactoId=11111111-1111-4111-8111-111111111111',
      '/api/conversaciones/11111111-1111-4111-8111-111111111111/mensajes',
      '/api/asignaciones-rol?contactoId=11111111-1111-4111-8111-111111111111',
    ])('GET %s → 401', async (ruta) => {
      expect((await anonimo(app).get(ruta)).status).toBe(401);
    });
  });

  describe('Contactos', () => {
    it('sin sesión no se puede dar de alta', async () => {
      const res = await anonimo(app)
        .post('/api/contactos')
        .send({
          tipoPersona: 'FISICA',
          tipoDocumentoCodigo: 'DNI',
          numeroDocumento: `${RUN}-X`,
          nombreCompleto: 'X',
        });
      expect(res.status).toBe(401);
    });

    it('alta de Contacto', async () => {
      const res = await agente.post('/api/contactos').send({
        tipoPersona: 'FISICA',
        tipoDocumentoCodigo: 'DNI',
        numeroDocumento: `${RUN}-1`,
        nombreCompleto: `Martina Prueba ${RUN}`,
        telefono: '+54 294 400-0000',
        email: 'martina.prueba@example.com',
      });
      expect(res.status).toBe(201);
      expect(res.body.nombreCompleto).toBe(`Martina Prueba ${RUN}`);
      contactoId = res.body.id;
    });

    it('no permite dos Contactos con el mismo documento (409 con mensaje legible)', async () => {
      const res = await agente.post('/api/contactos').send({
        tipoPersona: 'FISICA',
        tipoDocumentoCodigo: 'DNI',
        numeroDocumento: `${RUN}-1`,
        nombreCompleto: 'Duplicado',
      });
      expect(res.status).toBe(409);
      expect(typeof res.body.message).toBe('string');
    });

    it('valida los datos de entrada (400)', async () => {
      const res = await agente
        .post('/api/contactos')
        .send({ tipoPersona: 'FISICA', nombreCompleto: 'Sin documento' });
      expect(res.status).toBe(400);
    });

    it('búsqueda por nombre (sin distinguir mayúsculas) y por documento', async () => {
      const porNombre = await agente
        .get('/api/contactos')
        .query({ q: `martina prueba ${RUN}`.toUpperCase() });
      expect(porNombre.status).toBe(200);
      expect(porNombre.body.map((c: { id: string }) => c.id)).toContain(contactoId);

      const porDocumento = await agente.get('/api/contactos').query({ q: `${RUN}-1` });
      expect(porDocumento.body.map((c: { id: string }) => c.id)).toEqual([contactoId]);
    });

    it('ficha y edición', async () => {
      const editado = await agente
        .patch(`/api/contactos/${contactoId}`)
        .send({ telefono: '+54 294 411-1111', notas: 'Prefiere WhatsApp' });
      expect(editado.status).toBe(200);

      const ficha = await agente.get(`/api/contactos/${contactoId}`);
      expect(ficha.status).toBe(200);
      expect(ficha.body.telefono).toBe('+54 294 411-1111');
      expect(ficha.body.notas).toBe('Prefiere WhatsApp');
    });
  });

  describe('Leads', () => {
    it('alta de Lead para el Contacto, asignado a un agente', async () => {
      const res = await agente.post('/api/leads').send({
        contactoId,
        origenCodigo: 'whatsapp',
        prioridadCodigo: 'alta',
        agenteAsignadoId: agenteId,
        descripcion: '  Busca casa de 3 dormitorios en Melipal, hasta USD 180.000.  ',
      });
      expect(res.status).toBe(201);
      leadId = res.body.id;

      const ficha = await agente.get(`/api/leads/${leadId}`);
      expect(ficha.body.estado.codigo).toBe('nuevo');
      expect(ficha.body.agenteAsignadoId).toBe(agenteId);
      expect(ficha.body.descripcion).toBe('Busca casa de 3 dormitorios en Melipal, hasta USD 180.000.');
    });

    it('el agente es obligatorio y tiene que ser un usuario activo', async () => {
      const sinAgente = await agente.post('/api/leads').send({ contactoId, origenCodigo: 'whatsapp' });
      expect(sinAgente.status).toBe(400);
      const inexistente = await agente
        .post('/api/leads')
        .send({ contactoId, origenCodigo: 'whatsapp', agenteAsignadoId: '00000000-0000-4000-8000-000000000000' });
      expect(inexistente.status).toBe(400);
      const reasignarInexistente = await agente
        .patch(`/api/leads/${leadId}/agente`)
        .send({ agenteAsignadoId: '00000000-0000-4000-8000-000000000000' });
      expect(reasignarInexistente.status).toBe(400);
      // Un Lead viejo sin agente aparece con el filtro sinAgente.
      const { origenId, estadoId } = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });
      const viejo = await prisma.lead.create({ data: { contactoId, origenId, estadoId } });
      const sinAsignar = await agente.get('/api/leads').query({ sinAgente: 'true', contactoId });
      expect(sinAsignar.body.map((l: { id: string }) => l.id)).toEqual([viejo.id]);
      await prisma.lead.delete({ where: { id: viejo.id } });
    });

    it('la descripción se edita, y vacía se borra', async () => {
      const editada = await agente.patch(`/api/leads/${leadId}`).send({ descripcion: 'Ahora también acepta departamento.' });
      expect(editada.status).toBe(200);
      expect(editada.body.descripcion).toBe('Ahora también acepta departamento.');
      // Cambiar solo la prioridad no la toca.
      expect((await agente.patch(`/api/leads/${leadId}`).send({ prioridadCodigo: 'alta' })).body.descripcion).toBe(
        'Ahora también acepta departamento.',
      );
      expect((await agente.patch(`/api/leads/${leadId}`).send({ descripcion: '   ' })).body.descripcion).toBeNull();
      expect((await agente.patch(`/api/leads/${leadId}`).send({ descripcion: 'x'.repeat(5001) })).status).toBe(400);
    });

    it('reasignación de agente', async () => {
      const res = await agente
        .patch(`/api/leads/${leadId}/agente`)
        .send({ agenteAsignadoId: otroAgenteId });
      expect(res.status).toBe(200);
      const listado = await agente.get('/api/leads').query({ agenteAsignadoId: otroAgenteId });
      expect(listado.body.map((l: { id: string }) => l.id)).toContain(leadId);
    });

    it('avanza de estado siguiendo el embudo', async () => {
      const res = await agente
        .patch(`/api/leads/${leadId}/estado`)
        .send({ estadoCodigo: 'contactado' });
      expect(res.status).toBe(200);
      const ficha = await agente.get(`/api/leads/${leadId}`);
      expect(ficha.body.estado.codigo).toBe('contactado');
    });

    it('rechaza saltearse etapas con un 400 legible (no un 500)', async () => {
      const res = await agente
        .patch(`/api/leads/${leadId}/estado`)
        .send({ estadoCodigo: 'convertido' });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/contactado/);
    });

    it('perder un Lead exige motivo', async () => {
      const sinMotivo = await agente
        .patch(`/api/leads/${leadId}/estado`)
        .send({ estadoCodigo: 'perdido' });
      expect(sinMotivo.status).toBe(400);

      const conMotivo = await agente
        .patch(`/api/leads/${leadId}/estado`)
        .send({ estadoCodigo: 'perdido', motivoPerdidaCodigo: 'dejo_de_responder' });
      expect(conMotivo.status).toBe(200);
    });

    it('un Lead perdido queda cerrado', async () => {
      const res = await agente
        .patch(`/api/leads/${leadId}/estado`)
        .send({ estadoCodigo: 'contactado' });
      expect(res.status).toBe(400);
    });
  });

  describe('Consultas', () => {
    let consultaId: string;

    it('alta de Consulta del Contacto con lo que busca', async () => {
      const res = await agente.post('/api/consultas').send({
        contactoId,
        fecha: '2026-09-24',
        canalOrigenCodigo: 'whatsapp',
        operacionBuscadaCodigo: 'alquiler',
        presupuestoMonto: 850000,
        presupuestoMonedaCodigo: 'ARS',
        ubicacionBuscada: 'Centro, Bariloche',
        dormitorios: 2,
      });
      expect(res.status).toBe(201);
      consultaId = res.body.id;
    });

    it('se vincula al Lead y aparece en el historial del Contacto', async () => {
      const vinculada = await agente.patch(`/api/consultas/${consultaId}/lead`).send({ leadId });
      expect(vinculada.status).toBe(200);

      const delContacto = await agente.get('/api/consultas').query({ contactoId });
      expect(delContacto.status).toBe(200);
      const consulta = delContacto.body.find((c: { id: string }) => c.id === consultaId);
      expect(consulta).toBeDefined();
      expect(consulta.leadId).toBe(leadId);
    });
  });
  describe('Roles de Contacto y listado paginado', () => {
    const prefijo = `${RUN}-R`;
    const ids: string[] = [];
    const asignaciones: Record<string, string> = {};

    beforeAll(async () => {
      for (const letra of ['A', 'B', 'C']) {
        const res = await agente.post('/api/contactos').send({
          tipoPersona: 'FISICA',
          tipoDocumentoCodigo: 'DNI',
          numeroDocumento: `${prefijo}${letra}`,
          nombreCompleto: `Rol ${letra} ${RUN}`,
        });
        ids.push(res.body.id);
      }
    });

    it('el catálogo incluye los roles nuevos (cliente, colega, proveedor…)', async () => {
      const res = await agente.get('/api/catalogos/rol_contacto');
      const codigos = res.body.map((v: { codigo: string }) => v.codigo);
      expect(codigos).toEqual(expect.arrayContaining(['cliente', 'comprador', 'vendedor', 'proveedor', 'colega']));
    });

    it('asigna roles nuevos y filtra el listado por rol vigente (con total)', async () => {
      for (const [i, rolCodigo] of ['cliente', 'cliente', 'colega'].entries()) {
        const res = await agente.post('/api/asignaciones-rol').send({ contactoId: ids[i], rolCodigo });
        expect(res.status).toBe(201);
        if (i === 0) asignaciones.clienteA = res.body.id;
      }
      const clientes = await agente.get('/api/contactos').query({ q: prefijo, rol: 'cliente' });
      expect(clientes.body.map((c: { id: string }) => c.id).sort()).toEqual([ids[0], ids[1]].sort());
      const total = await agente.get('/api/contactos/total').query({ q: prefijo, rol: 'cliente' });
      expect(total.body).toEqual({ total: 2 });
    });

    it('pagina en orden alfabético estable', async () => {
      const p1 = await agente.get('/api/contactos').query({ q: prefijo, porPagina: 2, pagina: 1 });
      const p2 = await agente.get('/api/contactos').query({ q: prefijo, porPagina: 2, pagina: 2 });
      expect(p1.body.map((c: { id: string }) => c.id)).toEqual([ids[0], ids[1]]);
      expect(p2.body.map((c: { id: string }) => c.id)).toEqual([ids[2]]);
    });

    it('orden=recientes devuelve primero los últimos dados de alta', async () => {
      const res = await agente.get('/api/contactos').query({ q: prefijo, orden: 'recientes' });
      expect(res.body.map((c: { id: string }) => c.id)).toEqual([ids[2], ids[1], ids[0]]);
      expect((await agente.get('/api/contactos').query({ orden: 'cualquiera' })).status).toBe(400);
    });

    it('rechaza parámetros de paginación inválidos (400)', async () => {
      expect((await agente.get('/api/contactos').query({ porPagina: 500 })).status).toBe(400);
      expect((await agente.get('/api/contactos').query({ pagina: 0 })).status).toBe(400);
    });

    it('quitar un rol (cerrar la asignación) lo saca del filtro y lo deja en el historial', async () => {
      const res = await agente.post(`/api/asignaciones-rol/${asignaciones.clienteA}/cerrar`);
      expect(res.status).toBe(201);
      const clientes = await agente.get('/api/contactos').query({ q: prefijo, rol: 'cliente' });
      expect(clientes.body.map((c: { id: string }) => c.id)).toEqual([ids[1]]);
      const historial = await agente.get('/api/asignaciones-rol').query({ contactoId: ids[0] });
      expect(historial.body[0].vigenteHasta).not.toBeNull();
    });
  });
});

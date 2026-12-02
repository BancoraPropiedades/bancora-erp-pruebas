import type { INestApplication } from '@nestjs/common';
import { ComercialModule } from '@domains/comercial/comercial.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Etapa 4 (2026-09-24) — flujo diario de un agente en Comercial, por HTTP
 * real contra Postgres real: alta, búsqueda, ficha y edición de Contacto;
 * Consulta (desde 2026-11-18 lleva también el seguimiento que era del
 * Lead) con asignación y embudo; registro en caliente.
 * Todo lo creado lleva el prefijo del run y se borra en `afterAll`.
 */
describe('Comercial — Contactos y Consultas (integración HTTP real)', () => {
  const RUN = `TEST-COM-${Date.now()}`;

  let app: INestApplication;
  let prisma: PrismaService;
  let agente: Navegador;
  let agenteId: string;
  let otroAgenteId: string;

  let contactoId: string;
  let consultaId: string;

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
    // Los contactos del registro en caliente quedan "Sin documentar" con el teléfono del run.
    const rapidos = await prisma.contacto.findMany({
      where: { nombreCompleto: { startsWith: RUN } },
      select: { id: true },
    });
    const ids = [...contactos, ...rapidos].map((c) => c.id);
    await prisma.revisionTexto.deleteMany({
      where: { entidadTipo: 'CONSULTA', editadoPorId: agenteId, campo: 'observaciones' },
    });
    await prisma.consulta.deleteMany({ where: { contactoId: { in: ids } } });
    await prisma.asignacionRol.deleteMany({ where: { contactoId: { in: ids } } });
    await prisma.contacto.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
    await app.close();
  });

  describe('Sin sesión no se lee nada (datos de clientes)', () => {
    it.each([
      '/api/contactos',
      '/api/contactos/11111111-1111-4111-8111-111111111111',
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

    it('DNI y CUIT juntos, sin excluirse; validados; únicos; se buscan sin puntos', async () => {
      const dni = String(Date.now()).slice(-8);
      const base = `20${dni}`;
      const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
      const resto = 11 - (pesos.reduce((s, p, i) => s + p * Number(base[i]), 0) % 11);
      const cuit = `${base}${resto === 11 ? 0 : resto === 10 ? 9 : resto}`;
      const res = await agente.post('/api/contactos').send({
        tipoPersona: 'FISICA',
        dni: `${dni.slice(0, 2)}.${dni.slice(2, 5)}.${dni.slice(5)}`,
        cuit: `${cuit.slice(0, 2)}-${cuit.slice(2, 10)}-${cuit.slice(10)}`,
        nombreCompleto: `${RUN} Con DNI y CUIT`,
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        dni,
        cuit,
        numeroDocumento: dni,
        tipoDocumento: { codigo: 'DNI' },
      });
      // Mismo DNI en otro contacto: 409 con el nombre del dueño.
      const repetido = await agente
        .post('/api/contactos')
        .send({ tipoPersona: 'FISICA', dni, nombreCompleto: `${RUN} Otro` });
      expect(repetido.status).toBe(409);
      expect(repetido.body.message).toContain('Con DNI y CUIT');
      // CUIT mal escrito: 400.
      expect(
        (await agente.patch(`/api/contactos/${res.body.id}`).send({ cuit: '20-11111111-1' }))
          .status,
      ).toBe(400);
      // Borrar el CUIT no toca el DNI.
      const sinCuit = await agente.patch(`/api/contactos/${res.body.id}`).send({ cuit: null });
      expect(sinCuit.body).toMatchObject({ dni, cuit: null });
      const porCuit = await agente
        .get('/api/contactos')
        .query({ q: dni.slice(0, 2) + '.' + dni.slice(2) });
      expect(porCuit.body.map((c: { id: string }) => c.id)).toContain(res.body.id);
      // Los dos borrados y sin teléfono: no queda cómo identificarlo.
      expect((await agente.patch(`/api/contactos/${res.body.id}`).send({ dni: null })).status).toBe(
        400,
      );
      await prisma.contacto.update({
        where: { id: res.body.id },
        data: { numeroDocumento: `${RUN}-dc` },
      });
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

  describe('Consultas (qué busca + seguimiento)', () => {
    it('alta con lo que busca: arranca nueva y, sin indicar agente, la sigue quien la carga', async () => {
      const res = await agente.post('/api/consultas').send({
        contactoId,
        canalOrigenCodigo: 'whatsapp',
        origenCodigo: 'whatsapp',
        prioridadCodigo: 'alta',
        operacionBuscadaCodigo: 'alquiler_permanente',
        presupuestoMonto: 850000,
        presupuestoMonedaCodigo: 'ARS',
        ubicacionBuscada: '  Centro, Bariloche ',
        dormitorios: 2,
        observaciones: '  Busca 2 dormitorios cerca del centro.  ',
      });
      expect(res.status).toBe(201);
      consultaId = res.body.id;
      expect(res.body.estado.codigo).toBe('nueva');
      expect(res.body.agenteAsignadoId).toBe(agenteId);
      expect(res.body.origen.codigo).toBe('whatsapp');
      expect(res.body.ubicacionBuscada).toBe('Centro, Bariloche');
      expect(res.body.observaciones).toBe('Busca 2 dormitorios cerca del centro.');

      const delContacto = await agente.get('/api/consultas').query({ contactoId });
      expect(delContacto.body.map((c: { id: string }) => c.id)).toContain(consultaId);
    });

    it('el agente tiene que ser un usuario activo', async () => {
      const inexistente = await agente
        .post('/api/consultas')
        .send({ contactoId, agenteAsignadoId: '00000000-0000-4000-8000-000000000000' });
      expect(inexistente.status).toBe(400);
      const reasignar = await agente
        .patch(`/api/consultas/${consultaId}/agente`)
        .send({ agenteAsignadoId: '00000000-0000-4000-8000-000000000000' });
      expect(reasignar.status).toBe(400);
    });

    it('las observaciones se editan (la anterior queda en el historial) y vacías se borran', async () => {
      const editada = await agente
        .patch(`/api/consultas/${consultaId}`)
        .send({ observaciones: 'Ahora también acepta casa.' });
      expect(editada.status).toBe(200);
      expect(editada.body.observaciones).toBe('Ahora también acepta casa.');
      const versiones = await agente
        .get('/api/revisiones')
        .query({ entidadTipo: 'CONSULTA', entidadId: consultaId });
      expect(versiones.body[0]).toMatchObject({
        campo: 'observaciones',
        valorAnterior: 'Busca 2 dormitorios cerca del centro.',
      });
      // Cambiar solo la prioridad no las toca.
      expect(
        (await agente.patch(`/api/consultas/${consultaId}`).send({ prioridadCodigo: 'media' })).body
          .observaciones,
      ).toBe('Ahora también acepta casa.');
      expect(
        (await agente.patch(`/api/consultas/${consultaId}`).send({ observaciones: '   ' })).body
          .observaciones,
      ).toBeNull();
      expect(
        (
          await agente
            .patch(`/api/consultas/${consultaId}`)
            .send({ observaciones: 'x'.repeat(5001) })
        ).status,
      ).toBe(400);
    });

    it('reasignación de agente y filtro por agente', async () => {
      const res = await agente
        .patch(`/api/consultas/${consultaId}/agente`)
        .send({ agenteAsignadoId: otroAgenteId });
      expect(res.status).toBe(200);
      const listado = await agente.get('/api/consultas').query({ agenteAsignadoId: otroAgenteId });
      expect(listado.body.map((c: { id: string }) => c.id)).toContain(consultaId);
    });

    it('avanza por el embudo (desde nueva puede ir directo a buscando opciones)', async () => {
      const res = await agente
        .patch(`/api/consultas/${consultaId}/estado`)
        .send({ estadoCodigo: 'activa' });
      expect(res.status).toBe(200);
      expect(res.body.estado.codigo).toBe('activa');
      const abiertas = await agente.get('/api/consultas').query({ contactoId, abiertas: 'true' });
      expect(abiertas.body.map((c: { id: string }) => c.id)).toContain(consultaId);
    });

    it('rechaza saltearse etapas con un 400 legible (no un 500)', async () => {
      const res = await agente
        .patch(`/api/consultas/${consultaId}/estado`)
        .send({ estadoCodigo: 'ganada' });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/activa/);
    });

    it('se filtra por tipo de operación y se cuentan las abiertas por tipo', async () => {
      const porTipo = await agente
        .get('/api/consultas')
        .query({ contactoId, operacion: 'alquiler_permanente,venta' });
      expect(porTipo.body.map((c: { id: string }) => c.id)).toContain(consultaId);
      const otroTipo = await agente
        .get('/api/consultas')
        .query({ contactoId, operacion: 'compra' });
      expect(otroTipo.body.map((c: { id: string }) => c.id)).not.toContain(consultaId);
      const conteo = await agente.get('/api/consultas/por-operacion');
      expect(conteo.status).toBe(200);
      expect(conteo.body.map((t: { codigo: string }) => t.codigo)).toEqual(
        expect.arrayContaining([
          'compra',
          'alquiler_permanente',
          'alquiler_temporario',
          'venta',
          'poner_alquiler',
        ]),
      );
      expect(
        conteo.body.find((t: { codigo: string }) => t.codigo === 'alquiler_permanente').abiertas,
      ).toBeGreaterThanOrEqual(1);
    });

    it('perderla exige motivo y queda cerrada', async () => {
      expect(
        (
          await agente
            .patch(`/api/consultas/${consultaId}/estado`)
            .send({ estadoCodigo: 'perdida' })
        ).status,
      ).toBe(400);
      const conMotivo = await agente
        .patch(`/api/consultas/${consultaId}/estado`)
        .send({ estadoCodigo: 'perdida', motivoPerdidaCodigo: 'dejo_de_responder' });
      expect(conMotivo.status).toBe(200);
      expect(conMotivo.body.cerradoAt).not.toBeNull();
      expect(
        (await agente.patch(`/api/consultas/${consultaId}/estado`).send({ estadoCodigo: 'activa' }))
          .status,
      ).toBe(400);
      const abiertas = await agente.get('/api/consultas').query({ contactoId, abiertas: 'true' });
      expect(abiertas.body.map((c: { id: string }) => c.id)).not.toContain(consultaId);
    });
  });

  describe('Registro en caliente', () => {
    const telefono = `294 15 ${String(Date.now()).slice(-7)}`;

    it('persona nueva: se crea "Sin documentar" con su consulta', async () => {
      const res = await agente.post('/api/consultas/rapida').send({
        contacto: { nombreCompleto: `${RUN} Rápido`, telefono },
        operacionBuscadaCodigo: 'compra',
        presupuestoMonto: 120000,
        ubicacionBuscada: 'Melipal',
        origenCodigo: 'portal_inmobiliario',
      });
      expect(res.status).toBe(201);
      expect(res.body.contactoNuevo).toBe(true);
      expect(res.body.consulta.operacionBuscada.codigo).toBe('compra');
      expect(res.body.consulta.presupuestoMoneda.codigo).toBe('USD');
      expect(res.body.consulta.agenteAsignadoId).toBe(agenteId);
      const contacto = await prisma.contacto.findUniqueOrThrow({
        where: { id: res.body.contactoId },
        include: { tipoDocumento: true },
      });
      expect(contacto.tipoDocumento.codigo).toBe('SIN_DOC');
    });

    it('el mismo teléfono escrito de otra forma no duplica a la persona', async () => {
      const otraForma = `+54 9 294 ${telefono.slice(-7)}`;
      const res = await agente.post('/api/consultas/rapida').send({
        contacto: { nombreCompleto: `${RUN} Rápido otra vez`, telefono: otraForma },
        operacionBuscadaCodigo: 'alquiler_permanente',
      });
      expect(res.status).toBe(201);
      expect(res.body.contactoNuevo).toBe(false);
      expect(
        (await agente.get('/api/consultas').query({ contactoId: res.body.contactoId })).body,
      ).toHaveLength(2);
    });

    it('contacto existente, y datos inválidos con 400', async () => {
      const res = await agente
        .post('/api/consultas/rapida')
        .send({ contactoId, operacionBuscadaCodigo: 'compra' });
      expect(res.status).toBe(201);
      expect(res.body.contactoId).toBe(contactoId);
      expect(
        (await agente.post('/api/consultas/rapida').send({ operacionBuscadaCodigo: 'compra' }))
          .status,
      ).toBe(400);
      expect(
        (
          await agente
            .post('/api/consultas/rapida')
            .send({ contactoId, operacionBuscadaCodigo: 'permuta' })
        ).status,
      ).toBe(400);
    });
  });

  describe('Cumpleaños', () => {
    // "Hoy" en Argentina, como lo calcula la API.
    const hoy = new Date(Date.now() - 3 * 3600_000);
    const dia = hoy.getUTCDate();
    const mes = hoy.getUTCMonth() + 1;

    it('se carga en el contacto (el año es opcional) y valida la fecha', async () => {
      const ok = await agente
        .patch(`/api/contactos/${contactoId}`)
        .send({ nacimientoDia: dia, nacimientoMes: mes, nacimientoAnio: 1990 });
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({
        nacimientoDia: dia,
        nacimientoMes: mes,
        nacimientoAnio: 1990,
      });
      expect(
        (
          await agente
            .patch(`/api/contactos/${contactoId}`)
            .send({ nacimientoDia: 31, nacimientoMes: 4 })
        ).status,
      ).toBe(400);
      expect(
        (await agente.patch(`/api/contactos/${contactoId}`).send({ nacimientoDia: 10 })).status,
      ).toBe(400);
    });

    it('aparece en los cumpleaños de hoy con el saludo propio del usuario', async () => {
      await agente.patch('/api/cumpleanos/saludo').send({ texto: 'Feliz día, {nombre}!' });
      const res = await agente.get('/api/cumpleanos').query({ dias: 0 });
      expect(res.status).toBe(200);
      const fila = res.body.find((c: { contactoId: string }) => c.contactoId === contactoId);
      expect(fila).toMatchObject({ enDias: 0, cumple: hoy.getUTCFullYear() - 1990 });
      expect(fila.saludo).toMatch(/^Feliz día, \S+!$/);
      // Vacío vuelve al saludo de Bancora.
      const reset = await agente.patch('/api/cumpleanos/saludo').send({ texto: '' });
      expect(reset.body.texto).toBeNull();
      expect(reset.body.porDefecto).toMatch(/\{nombre\}/);
    });

    it('null borra el cumpleaños', async () => {
      const res = await agente
        .patch(`/api/contactos/${contactoId}`)
        .send({ nacimientoDia: null, nacimientoMes: null, nacimientoAnio: null });
      expect(res.body.nacimientoDia).toBeNull();
    });
  });

  describe('Etiquetas', () => {
    const nombre = `Inversor ${RUN}`;
    let codigo: string;

    afterAll(async () => {
      const valor = await prisma.catalogoValor.findFirst({ where: { codigo } });
      if (valor) {
        await prisma.asignacionRol.deleteMany({ where: { rolId: valor.id } });
        await prisma.catalogoValor.delete({ where: { id: valor.id } });
      }
    });

    it('cualquiera crea una etiqueta; escrita distinto es la misma', async () => {
      const creada = await agente.post('/api/etiquetas-contacto').send({ nombre: `  ${nombre} ` });
      expect(creada.status).toBe(201);
      expect(creada.body.etiqueta).toBe(nombre);
      codigo = creada.body.codigo;
      const otraVez = await agente
        .post('/api/etiquetas-contacto')
        .send({ nombre: nombre.toUpperCase() });
      expect(otraVez.body.id).toBe(creada.body.id);
    });

    it('se le ponen varias a un contacto y se filtra por ellas', async () => {
      const res = await agente
        .put(`/api/etiquetas-contacto/${contactoId}`)
        .send({ codigos: [codigo, 'cliente'] });
      expect(res.status).toBe(200);
      expect(res.body.map((a: { rol: { codigo: string } }) => a.rol.codigo).sort()).toEqual(
        [codigo, 'cliente'].sort(),
      );
      const filtrados = await agente.get('/api/contactos').query({ rol: `${codigo},escribano` });
      expect(filtrados.body.map((c: { id: string }) => c.id)).toContain(contactoId);
    });

    it('sacar una la cierra (queda en el historial) y una desconocida da 400', async () => {
      const res = await agente
        .put(`/api/etiquetas-contacto/${contactoId}`)
        .send({ codigos: ['cliente'] });
      expect(res.body.map((a: { rol: { codigo: string } }) => a.rol.codigo)).toEqual(['cliente']);
      const historial = await agente.get('/api/asignaciones-rol').query({ contactoId });
      const cerrada = historial.body.find(
        (a: { rol: { codigo: string } }) => a.rol.codigo === codigo,
      );
      expect(cerrada.vigenteHasta).not.toBeNull();
      expect(
        (await agente.put(`/api/etiquetas-contacto/${contactoId}`).send({ codigos: ['no_existe'] }))
          .status,
      ).toBe(400);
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
      expect(codigos).toEqual(
        expect.arrayContaining(['cliente', 'comprador', 'vendedor', 'proveedor', 'colega']),
      );
    });

    it('asigna roles nuevos y filtra el listado por rol vigente (con total)', async () => {
      for (const [i, rolCodigo] of ['cliente', 'cliente', 'colega'].entries()) {
        const res = await agente
          .post('/api/asignaciones-rol')
          .send({ contactoId: ids[i], rolCodigo });
        expect(res.status).toBe(201);
        if (i === 0) asignaciones.clienteA = res.body.id;
      }
      const clientes = await agente.get('/api/contactos').query({ q: prefijo, rol: 'cliente' });
      expect(clientes.body.map((c: { id: string }) => c.id).sort()).toEqual(
        [ids[0], ids[1]].sort(),
      );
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

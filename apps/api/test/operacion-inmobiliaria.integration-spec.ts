import type { INestApplication } from '@nestjs/common';
import { OperacionInmobiliariaModule } from '@domains/operacion-inmobiliaria/operacion-inmobiliaria.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Etapa 4 (2026-09-24) — Operación Inmobiliaria por HTTP real: listado,
 * búsqueda y ficha de Propiedad; ciclo de una Oferta (alta, edición de
 * precio, fin de vigencia). Trabaja sobre una Propiedad ya sembrada y
 * borra solo las Ofertas que crea (`codigoReferencia` con el prefijo del run).
 */
describe('Operación Inmobiliaria — Propiedades y Ofertas (integración HTTP real)', () => {
  const RUN = `TEST-OI-${Date.now()}`;

  let app: INestApplication;
  let prisma: PrismaService;
  let agente: Navegador;
  let propiedad: { id: string; direccionCalle: string };
  let ofertaId: string;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([OperacionInmobiliariaModule]));
    const { agente: usuarioAgente } = await usuariosSeed(prisma);
    agente = await sesion(app, usuarioAgente.email);

    const unaPropiedad = await prisma.propiedad.findFirst({
      where: { deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    if (!unaPropiedad)
      throw new Error('No hay ninguna Propiedad sembrada — este test necesita al menos una.');
    propiedad = unaPropiedad;
  }, 30_000);

  afterAll(async () => {
    const ofertas = await prisma.oferta.findMany({
      where: { codigoReferencia: { startsWith: RUN } },
      select: { id: true },
    });
    const ids = ofertas.map((o) => o.id);
    await prisma.ofertaCaracteristica.deleteMany({ where: { ofertaId: { in: ids } } });
    await prisma.oferta.deleteMany({ where: { id: { in: ids } } });
    await prisma.propiedad.deleteMany({ where: { direccionCalle: { startsWith: RUN } } });
    await prisma.$disconnect();
    await app.close();
  });

  describe('Sin sesión no se lee nada', () => {
    it.each([
      '/api/propiedades',
      '/api/ofertas',
      '/api/contratos?propiedadId=11111111-1111-4111-8111-111111111111',
      '/api/titularidades?propiedadId=11111111-1111-4111-8111-111111111111',
    ])('GET %s → 401', async (ruta) => {
      expect((await anonimo(app).get(ruta)).status).toBe(401);
    });
  });

  describe('Propiedades', () => {
    it('listado con tipo de propiedad', async () => {
      const res = await agente.get('/api/propiedades');
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0].tipoPropiedad).toBeDefined();
    });

    it('búsqueda por calle sin distinguir mayúsculas', async () => {
      const res = await agente
        .get('/api/propiedades')
        .query({ q: propiedad.direccionCalle.toUpperCase() });
      expect(res.body.map((p: { id: string }) => p.id)).toContain(propiedad.id);
    });

    it('ficha de Propiedad; id inexistente → 404; id mal formado → 400', async () => {
      const ficha = await agente.get(`/api/propiedades/${propiedad.id}`);
      expect(ficha.status).toBe(200);
      expect(Array.isArray(ficha.body.ofertas)).toBe(true);

      expect(
        (await agente.get('/api/propiedades/11111111-1111-4111-8111-111111111111')).status,
      ).toBe(404);
      expect((await agente.get('/api/propiedades/no-es-un-id')).status).toBe(400);
    });
  });

  describe('Alta y edición de Propiedad', () => {
    let nuevaId: string;

    it('sin sesión no se puede dar de alta', async () => {
      const res = await anonimo(app)
        .post('/api/propiedades')
        .send({ tipoPropiedadCodigo: 'departamento', direccionCalle: `${RUN} Mitre`, direccionAltura: '100' });
      expect(res.status).toBe(401);
    });

    it('alta de departamento con todos los datos operativos', async () => {
      const res = await agente.post('/api/propiedades').send({
        tipoPropiedadCodigo: 'departamento',
        direccionCalle: `${RUN} Mitre`,
        direccionAltura: '100',
        direccionUnidad: '3° B',
        direccionBarrio: 'Centro',
        ambientes: 3,
        dormitorios: 2,
        banos: 1,
        m2Cubiertos: 65.5,
        expensasMonto: 85000,
        expensasMonedaCodigo: 'ARS',
        servicios: 'Agua, gas natural, luz',
        ubicacionLlaves: 'Portería, a nombre de Bancora',
        instruccionesAcceso: 'Timbre 3B, avisar al encargado',
        notasInternas: 'Propietario prefiere WhatsApp',
      });
      expect(res.status).toBe(201);
      expect(res.body.direccionUnidad).toBe('3° B');
      expect(res.body.expensasMoneda.codigo).toBe('ARS');
      expect(Number(res.body.expensasMonto)).toBe(85000);
      nuevaId = res.body.id;
    });

    it('alta de terreno solo con dirección y metros', async () => {
      const res = await agente.post('/api/propiedades').send({
        tipoPropiedadCodigo: 'terreno',
        direccionCalle: `${RUN} Ruta 40`,
        direccionAltura: 's/n',
        m2Totales: 1200,
      });
      expect(res.status).toBe(201);
      expect(res.body.tipoPropiedad.codigo).toBe('terreno');
    });

    it('rechaza datos inválidos (400): expensas sin moneda, ambientes negativos, sin calle', async () => {
      const base = { tipoPropiedadCodigo: 'casa', direccionCalle: `${RUN} X`, direccionAltura: '1' };
      expect((await agente.post('/api/propiedades').send({ ...base, expensasMonto: 1000 })).status).toBe(400);
      expect((await agente.post('/api/propiedades').send({ ...base, ambientes: -1 })).status).toBe(400);
      expect((await agente.post('/api/propiedades').send({ ...base, direccionCalle: '' })).status).toBe(400);
    });

    it('edición: cambia un campo, vacía otro con null y no deja vaciar la calle', async () => {
      const res = await agente
        .patch(`/api/propiedades/${nuevaId}`)
        .send({ ubicacionLlaves: 'Inmobiliaria, llavero 12', notasInternas: null });
      expect(res.status).toBe(200);
      expect(res.body.ubicacionLlaves).toBe('Inmobiliaria, llavero 12');
      expect(res.body.notasInternas).toBeNull();
      expect(res.body.direccionUnidad).toBe('3° B');

      const vaciarCalle = await agente.patch(`/api/propiedades/${nuevaId}`).send({ direccionCalle: null });
      expect(vaciarCalle.status).toBe(400);
    });

    it('quitar las expensas limpia también la moneda', async () => {
      const res = await agente.patch(`/api/propiedades/${nuevaId}`).send({ expensasMonto: null });
      expect(res.status).toBe(200);
      expect(res.body.expensasMonto).toBeNull();
      expect(res.body.expensasMoneda).toBeNull();
    });
  });

  describe('Ofertas', () => {
    it('sin sesión no se puede publicar una Oferta', async () => {
      const res = await anonimo(app).post('/api/ofertas').send({});
      expect(res.status).toBe(401);
    });

    it('alta de Oferta de alquiler sobre la Propiedad', async () => {
      const res = await agente.post('/api/ofertas').send({
        propiedadId: propiedad.id,
        operacionCodigo: 'alquiler',
        precio: 900000,
        monedaCodigo: 'ARS',
        estadoPublicacionCodigo: 'publicada',
        codigoReferencia: `${RUN}-A`,
        vigenteDesde: '2026-09-01',
      });
      expect(res.status).toBe(201);
      ofertaId = res.body.id;
    });

    it('un código de catálogo inexistente se rechaza (no 500)', async () => {
      const res = await agente.post('/api/ofertas').send({
        propiedadId: propiedad.id,
        operacionCodigo: 'permuta-inventada',
        precio: 1,
        monedaCodigo: 'ARS',
        estadoPublicacionCodigo: 'publicada',
        codigoReferencia: `${RUN}-B`,
        vigenteDesde: '2026-09-01',
      });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    });

    it('aparece en la ficha de la Propiedad y en el listado de vigentes', async () => {
      const ficha = await agente.get(`/api/propiedades/${propiedad.id}`);
      expect(ficha.body.ofertas.map((o: { id: string }) => o.id)).toContain(ofertaId);

      const vigentes = await agente
        .get('/api/ofertas')
        .query({ propiedadId: propiedad.id, soloVigentes: 'true' });
      expect(vigentes.body.map((o: { id: string }) => o.id)).toContain(ofertaId);
    });

    it('edición de precio', async () => {
      const res = await agente.patch(`/api/ofertas/${ofertaId}`).send({ precio: 950000 });
      expect(res.status).toBe(200);
      const ficha = await agente.get(`/api/ofertas/${ofertaId}`);
      expect(Number(ficha.body.precio)).toBe(950000);
    });

    it('al finalizar la vigencia deja de figurar entre las vigentes', async () => {
      const res = await agente.patch(`/api/ofertas/${ofertaId}/finalizar`);
      expect(res.status).toBe(200);

      const vigentes = await agente
        .get('/api/ofertas')
        .query({ propiedadId: propiedad.id, soloVigentes: 'true' });
      expect(vigentes.body.map((o: { id: string }) => o.id)).not.toContain(ofertaId);
    });
  });
  describe('Oferta con datos comerciales (no negociables, link, características)', () => {
    let propiedadVentaId: string;
    let ofertaVentaId: string;

    beforeAll(async () => {
      const res = await agente.post('/api/propiedades').send({
        tipoPropiedadCodigo: 'casa',
        direccionCalle: `${RUN} Elflein`,
        direccionAltura: '500',
      });
      propiedadVentaId = res.body.id;
    });

    it('alta de venta con amoblado, mascotas y apto crédito', async () => {
      const res = await agente.post('/api/ofertas').send({
        propiedadId: propiedadVentaId,
        operacionCodigo: 'venta',
        precio: 185000,
        monedaCodigo: 'USD',
        estadoPublicacionCodigo: 'publicada',
        codigoReferencia: `${RUN}-V`,
        vigenteDesde: '2026-09-30',
        noNegociables: 'Precio en dólares billete',
        linkPublicacion: 'https://www.zonaprop.com.ar/propiedades/ejemplo-123.html',
        caracteristicasCodigos: ['amoblado', 'acepta_mascotas', 'apto_credito'],
      });
      expect(res.status).toBe(201);
      expect(res.body.noNegociables).toBe('Precio en dólares billete');
      expect(res.body.linkPublicacion).toContain('zonaprop');
      const codigos = res.body.caracteristicas.map((c: { caracteristica: { codigo: string } }) => c.caracteristica.codigo);
      expect(codigos.sort()).toEqual(['acepta_mascotas', 'amoblado', 'apto_credito']);
      ofertaVentaId = res.body.id;
    });

    it('un link que no es URL http(s) se rechaza (400)', async () => {
      const res = await agente.patch(`/api/ofertas/${ofertaVentaId}`).send({ linkPublicacion: 'zonaprop sin protocolo' });
      expect(res.status).toBe(400);
    });

    it('edición: reemplaza características, vacía no negociables y cambia el link', async () => {
      const res = await agente.patch(`/api/ofertas/${ofertaVentaId}`).send({
        caracteristicasCodigos: ['acepta_mascotas'],
        noNegociables: null,
        linkPublicacion: 'https://drive.google.com/ficha',
      });
      expect(res.status).toBe(200);
      expect(res.body.noNegociables).toBeNull();
      expect(res.body.linkPublicacion).toBe('https://drive.google.com/ficha');
      expect(res.body.caracteristicas.map((c: { caracteristica: { codigo: string } }) => c.caracteristica.codigo)).toEqual(['acepta_mascotas']);
      expect(Number(res.body.precio)).toBe(185000);
    });

    it('una Oferta finalizada ya no se puede editar (409)', async () => {
      expect((await agente.patch(`/api/ofertas/${ofertaVentaId}/finalizar`)).status).toBe(200);
      const res = await agente.patch(`/api/ofertas/${ofertaVentaId}`).send({ precio: 1 });
      expect(res.status).toBe(409);
    });
  });

  describe('Estado de la Propiedad', () => {
    let id: string;

    beforeAll(async () => {
      const res = await agente.post('/api/propiedades').send({
        tipoPropiedadCodigo: 'departamento',
        direccionCalle: `${RUN} Estado`,
        direccionAltura: '10',
      });
      id = res.body.id;
    });

    it('una propiedad nueva nace disponible', async () => {
      const res = await agente.get(`/api/propiedades/${id}`);
      expect(res.body.estado).toBe('DISPONIBLE');
      expect(res.body.estadoActualizadoEn).toBeNull();
    });

    it('sin motivo no cambia de estado (la nota es obligatoria)', async () => {
      expect((await agente.patch(`/api/propiedades/${id}/estado`).send({ estado: 'RESERVADA' })).status).toBe(400);
      expect((await agente.patch(`/api/propiedades/${id}/estado`).send({ estado: 'RESERVADA', nota: '  ' })).status).toBe(400);
      expect((await agente.get(`/api/propiedades/${id}`)).body.estado).toBe('DISPONIBLE');
    });

    it('cambia a reservada y registra cuándo', async () => {
      const res = await agente
        .patch(`/api/propiedades/${id}/estado`)
        .send({ estado: 'RESERVADA', nota: 'Seña de USD 2.000 de Juan Pérez' });
      expect(res.status).toBe(200);
      expect(res.body.estado).toBe('RESERVADA');
      expect(res.body.estadoActualizadoEn).not.toBeNull();
    });

    it('un estado inexistente se rechaza (400)', async () => {
      const res = await agente.patch(`/api/propiedades/${id}/estado`).send({ estado: 'PRESTADA', nota: 'x x x' });
      expect(res.status).toBe(400);
    });

    it('el listado filtra por estado', async () => {
      const reservadas = await agente.get('/api/propiedades').query({ estado: 'RESERVADA', q: RUN });
      expect(reservadas.body.map((p: { id: string }) => p.id)).toContain(id);
      const disponibles = await agente.get('/api/propiedades').query({ estado: 'DISPONIBLE', q: RUN });
      expect(disponibles.body.map((p: { id: string }) => p.id)).not.toContain(id);
    });
  });

  describe('Filtros del listado', () => {
    const ids: Record<string, string> = {};
    const barrio = `${RUN} Barrio Filtro`;

    beforeAll(async () => {
      const alta = async (clave: string, tipo: string, oferta?: { operacionCodigo: string; precio: number; monedaCodigo: string }) => {
        const res = await agente.post('/api/propiedades').send({
          tipoPropiedadCodigo: tipo,
          direccionCalle: `${RUN} Filtro ${clave}`,
          direccionAltura: '1',
          direccionBarrio: barrio,
        });
        ids[clave] = res.body.id;
        if (oferta) {
          const o = await agente.post('/api/ofertas').send({
            propiedadId: res.body.id,
            estadoPublicacionCodigo: 'publicada',
            vigenteDesde: '2026-10-01',
            codigoReferencia: `${RUN}-f-${clave}`,
            ...oferta,
          });
          expect(o.status).toBe(201);
        }
      };
      await alta('casaVenta', 'casa', { operacionCodigo: 'venta', precio: 150000, monedaCodigo: 'USD' });
      await alta('deptoAlquiler', 'departamento', { operacionCodigo: 'alquiler', precio: 600000, monedaCodigo: 'ARS' });
      await alta('deptoVentaCaro', 'departamento', { operacionCodigo: 'venta', precio: 400000, monedaCodigo: 'USD' });
      await alta('terrenoSinOferta', 'terreno');
    });

    const buscar = async (query: Record<string, string | number>) => {
      const res = await agente.get('/api/propiedades').query({ barrio, ...query });
      expect(res.status).toBe(200);
      return (res.body as { id: string }[]).map((p) => p.id).sort();
    };

    it('por barrio (sin distinguir mayúsculas) y tipo', async () => {
      expect(await buscar({ barrio: barrio.toUpperCase() })).toHaveLength(4);
      expect(await buscar({ tipo: 'departamento' })).toEqual([ids.deptoAlquiler, ids.deptoVentaCaro].sort());
    });

    it('por operación con oferta vigente', async () => {
      expect(await buscar({ operacion: 'venta' })).toEqual([ids.casaVenta, ids.deptoVentaCaro].sort());
      expect(await buscar({ operacion: 'alquiler' })).toEqual([ids.deptoAlquiler]);
    });

    it('por rango de precio en una moneda, sobre la misma oferta', async () => {
      expect(await buscar({ moneda: 'USD', precioMax: 200000 })).toEqual([ids.casaVenta]);
      expect(await buscar({ moneda: 'USD', precioMin: 200000 })).toEqual([ids.deptoVentaCaro]);
      expect(await buscar({ moneda: 'ARS', precioMin: 100000, operacion: 'venta' })).toEqual([]);
    });

    it('el listado trae el precio vigente y los barrios con su cantidad', async () => {
      const res = await agente.get('/api/propiedades').query({ barrio, tipo: 'casa' });
      expect(res.body[0].ofertas[0]).toMatchObject({ precio: '150000', moneda: { codigo: 'USD' }, operacion: { codigo: 'venta' } });
      const barrios = await agente.get('/api/propiedades/barrios');
      expect(barrios.body).toContainEqual({ barrio, cantidad: 4 });
    });

    it('precio sin moneda, rango invertido o valores inválidos se rechazan', async () => {
      expect((await agente.get('/api/propiedades').query({ precioMin: 1 })).status).toBe(400);
      expect((await agente.get('/api/propiedades').query({ moneda: 'USD', precioMin: 10, precioMax: 5 })).status).toBe(400);
      expect((await agente.get('/api/propiedades').query({ operacion: 'permuta' })).status).toBe(400);
      expect((await agente.get('/api/propiedades').query({ moneda: 'USD', precioMin: 'mucho' })).status).toBe(400);
    });
  });

  describe('Características de la Propiedad', () => {
    let id: string;

    beforeAll(async () => {
      const res = await agente.post('/api/propiedades').send({
        tipoPropiedadCodigo: 'casa',
        direccionCalle: `${RUN} Caracteristicas`,
        direccionAltura: '30',
        caracteristicasCodigos: ['pileta'],
      });
      expect(res.status).toBe(201);
      id = res.body.id;
      expect(res.body.caracteristicas.map((c: { caracteristica: { codigo: string } }) => c.caracteristica.codigo)).toEqual(['pileta']);
    });

    it('las físicas se reemplazan desde la Propiedad', async () => {
      const res = await agente.patch(`/api/propiedades/${id}`).send({ caracteristicasCodigos: ['parrilla', 'calefaccion'] });
      expect(res.status).toBe(200);
      const codigos = res.body.caracteristicas.map((c: { caracteristica: { codigo: string } }) => c.caracteristica.codigo);
      expect(codigos.sort()).toEqual(['calefaccion', 'parrilla']);
      expect((await agente.patch(`/api/propiedades/${id}`).send({ caracteristicasCodigos: [] })).body.caracteristicas).toEqual([]);
    });

    it('las comerciales no van en la Propiedad y las físicas no van en la Oferta', async () => {
      const enPropiedad = await agente.patch(`/api/propiedades/${id}`).send({ caracteristicasCodigos: ['amoblado'] });
      expect(enPropiedad.status).toBe(400);
      const enOferta = await agente.post('/api/ofertas').send({
        propiedadId: id,
        operacionCodigo: 'alquiler',
        precio: 500000,
        monedaCodigo: 'ARS',
        estadoPublicacionCodigo: 'borrador',
        vigenteDesde: '2026-10-01',
        codigoReferencia: `${RUN}-car`,
        caracteristicasCodigos: ['pileta'],
      });
      expect(enOferta.status).toBe(400);
      expect(enOferta.body.message).toContain('Características de la Propiedad');
    });
  });

  describe('Ficha única: título interno, etiquetas, expensas y características libres (2026-12-14)', () => {
    type Car = { valor: string | null; caracteristica: { id: string; codigo: string; etiqueta: string } };
    const nuba = `Nuba ${RUN}`;
    let id: string;

    beforeAll(async () => {
      const res = await agente.post('/api/propiedades').send({
        tipoPropiedadCodigo: 'departamento',
        direccionCalle: `${RUN} Ficha`,
        direccionAltura: '77',
        tituloInterno: nuba,
      });
      expect(res.status).toBe(201);
      id = res.body.id;
    });

    it('se encuentra por título interno, por etiqueta y por calle con altura', async () => {
      const res = await agente
        .patch(`/api/propiedades/${id}`)
        .send({ etiquetas: [`Moño Ána ${RUN}`, `mono ana ${RUN}`, ' '], calefaccion: 'Losa radiante' });
      expect(res.status).toBe(200);
      expect(res.body.etiquetas).toEqual([`Moño Ána ${RUN}`]);
      expect(res.body.calefaccion).toBe('Losa radiante');
      for (const q of [nuba.toUpperCase(), `mono ana ${RUN}`, `${RUN} ficha 77`]) {
        const lista = await agente.get(`/api/propiedades?q=${encodeURIComponent(q)}`);
        expect(lista.body.map((p: { id: string }) => p.id)).toEqual([id]);
      }
      const usadas = await agente.get('/api/propiedades/etiquetas');
      expect(usadas.status).toBe(200);
      expect(usadas.body).toContain(`Moño Ána ${RUN}`);
    });

    it('cargar un monto marca que paga expensas; "no paga" lo vacía', async () => {
      const con = await agente.patch(`/api/propiedades/${id}`).send({ expensasMonto: 90000, expensasMonedaCodigo: 'ARS' });
      expect(con.body.pagaExpensas).toBe(true);
      const sin = await agente.patch(`/api/propiedades/${id}`).send({ pagaExpensas: false });
      expect(sin.status).toBe(200);
      expect(sin.body.pagaExpensas).toBe(false);
      expect(sin.body.expensasMonto).toBeNull();
      expect(sin.body.expensasMoneda).toBeNull();
    });

    it('crea, reutiliza, edita y quita características', async () => {
      const ruta = `/api/propiedades/${id}/caracteristicas`;
      const nueva = await agente.post(ruta).send({ nombre: `Jardín ${RUN}`, valor: '40 m²' });
      expect(nueva.status).toBe(201);
      const creada = (nueva.body.caracteristicas as Car[])[0]!;
      expect(creada.caracteristica.etiqueta).toBe(`Jardín ${RUN}`);
      expect(creada.valor).toBe('40 m²');

      expect((await agente.post(ruta).send({ nombre: `jardin ${RUN}` })).status).toBe(409);
      expect((await agente.post(ruta).send({ nombre: 'Amoblado' })).status).toBe(400);

      // "parrilla" ya está en el catálogo: se reutiliza, y la libre que quedó sin uso sale.
      const editada = await agente.patch(`${ruta}/${creada.caracteristica.id}`).send({ nombre: 'parrilla', valor: 'techada' });
      expect(editada.status).toBe(200);
      const parrilla = (editada.body.caracteristicas as Car[])[0]!;
      expect([parrilla.caracteristica.codigo, parrilla.valor]).toEqual(['parrilla', 'techada']);
      expect(await prisma.catalogoValor.count({ where: { id: creada.caracteristica.id } })).toBe(0);

      // Reemplazar el conjunto no pisa el valor de las que siguen.
      const conjunto = await agente.patch(`/api/propiedades/${id}`).send({ caracteristicasCodigos: ['parrilla', 'pileta'] });
      expect((conjunto.body.caracteristicas as Car[]).map((c) => [c.caracteristica.codigo, c.valor])).toEqual([
        ['pileta', null],
        ['parrilla', 'techada'],
      ]);

      const quitada = await agente.delete(`${ruta}/${parrilla.caracteristica.id}`);
      expect(quitada.status).toBe(200);
      expect(quitada.body.caracteristicas).toHaveLength(1);
      expect(await prisma.catalogoValor.count({ where: { id: parrilla.caracteristica.id } })).toBe(1);
    });
  });

  describe('Servicios y cuentas (2026-12-14)', () => {
    it('se cargan de a poco, se leen con la ficha y se sacan', async () => {
      const alta = await agente
        .post('/api/propiedades')
        .send({ tipoPropiedadCodigo: 'casa', direccionCalle: `${RUN} Servicios`, direccionAltura: '5' });
      const ruta = `/api/propiedades/${alta.body.id}/servicios`;

      expect((await agente.post(ruta).send({ servicio: '  ' })).status).toBe(400);
      const luz = await agente.post(ruta).send({ servicio: 'Luz' });
      expect(luz.status).toBe(201);
      await agente.post(ruta).send({ servicio: 'Gas', empresa: 'Camuzzi' });

      const editado = await agente.patch(`${ruta}/${luz.body.id}`).send({ numeroCuenta: ' 123-456 ', titular: 'Juana' });
      expect(editado.status).toBe(200);
      expect(editado.body).toMatchObject({ servicio: 'Luz', numeroCuenta: '123-456', titular: 'Juana', empresa: null });
      expect((await agente.patch(`${ruta}/${luz.body.id}`).send({ servicio: null })).status).toBe(400);

      const ficha = await agente.get(`/api/propiedades/${alta.body.id}`);
      expect(ficha.body.serviciosCuentas.map((s: { servicio: string }) => s.servicio)).toEqual(['Luz', 'Gas']);

      // Desde otra propiedad no se toca.
      const ajena = `/api/propiedades/${propiedad.id}/servicios/${luz.body.id}`;
      expect((await agente.delete(ajena)).status).toBe(404);
      expect((await agente.delete(`${ruta}/${luz.body.id}`)).status).toBe(204);
      expect((await agente.delete(`${ruta}/${luz.body.id}`)).status).toBe(404);
    });
  });

  describe('Bitácora de la Propiedad', () => {
    let id: string;

    beforeAll(async () => {
      const res = await agente.post('/api/propiedades').send({
        tipoPropiedadCodigo: 'casa',
        direccionCalle: `${RUN} Bitacora`,
        direccionAltura: '20',
      });
      id = res.body.id;
    });

    it('notas manuales y cambios de estado quedan en una sola línea de tiempo, la más nueva primero', async () => {
      expect((await agente.post(`/api/propiedades/${id}/notas`).send({ texto: 'Visitó la familia Gómez' })).status).toBe(201);
      await agente.patch(`/api/propiedades/${id}/estado`).send({ estado: 'RESERVADA', nota: 'Reservada por la familia Gómez' });

      const res = await agente.get(`/api/propiedades/${id}/notas`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body[0]).toMatchObject({
        tipo: 'CAMBIO_ESTADO',
        texto: 'Reservada por la familia Gómez',
        estadoAnterior: 'DISPONIBLE',
        estadoNuevo: 'RESERVADA',
      });
      expect(res.body[0].autor.nombreCompleto).toBeTruthy();
      expect(res.body[1]).toMatchObject({ tipo: 'NOTA', texto: 'Visitó la familia Gómez', estadoNuevo: null });
    });

    // Desde 2026-11-12 el autor corrige su nota con historial (ver interacciones.integration-spec); borrar sigue sin existir.
    it('una nota vacía se rechaza, tampoco al editarla, y las notas no se borran', async () => {
      expect((await agente.post(`/api/propiedades/${id}/notas`).send({ texto: '' })).status).toBe(400);
      const [nota] = (await agente.get(`/api/propiedades/${id}/notas`)).body as { id: string }[];
      expect((await agente.patch(`/api/propiedades/${id}/notas/${nota!.id}`).send({ texto: '' })).status).toBe(400);
      expect((await agente.delete(`/api/propiedades/${id}/notas/${nota!.id}`)).status).toBe(404);
    });

    it('una propiedad inexistente responde 404', async () => {
      expect((await agente.get('/api/propiedades/00000000-0000-4000-8000-000000000000/notas')).status).toBe(404);
    });
  });
});

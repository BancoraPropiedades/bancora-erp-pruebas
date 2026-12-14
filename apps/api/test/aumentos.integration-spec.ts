import type { INestApplication } from '@nestjs/common';
import { ComercialModule } from '@domains/comercial/comercial.module';
import { OperacionInmobiliariaModule } from '@domains/operacion-inmobiliaria/operacion-inmobiliaria.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Aumentos de alquiler por índice y compraventa que pasa la titularidad
 * (2026-12-02), por HTTP real. En test no se consultan las fuentes
 * oficiales: los valores del ICL se cargan a mano.
 */
describe('Aumentos por índice y compraventa (integración HTTP real)', () => {
  const RUN = `TEST-AUM-${Date.now()}`;
  // Fechas de índice que no choquen con otras corridas: año lejano.
  const ICL_BASE = '2031-03-01';
  const ICL_AUMENTO = '2031-09-01';
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let propiedadId: string;
  let contratoId: string;
  const c: Record<string, string> = {};

  const valor = async (tipo: string, codigo: string) =>
    (await prisma.catalogoValor.findFirstOrThrow({ where: { codigo, catalogoTipo: { codigo: tipo } } })).id;
  const hoy = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([ComercialModule, OperacionInmobiliariaModule]));
    const usuarios = await usuariosSeed(prisma);
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);
    const dni = await valor('tipo_documento', 'DNI');
    for (const nombre of ['duena', 'inquilino', 'comprador1', 'comprador2']) {
      c[nombre] = (
        await prisma.contacto.create({
          data: { tipoPersona: 'FISICA', tipoDocumentoId: dni, numeroDocumento: `${RUN}-${nombre}`, nombreCompleto: `${RUN} ${nombre}` },
        })
      ).id;
    }
    propiedadId = (
      await prisma.propiedad.create({
        data: { tipoPropiedadId: await valor('tipo_propiedad', 'departamento'), direccionCalle: `${RUN} Mitre`, direccionAltura: '100' },
      })
    ).id;
    await prisma.titularidad.create({ data: { propiedadId, contactoId: c.duena!, porcentaje: 100, vigenteDesde: new Date('2020-01-01') } });
  }, 30_000);

  afterAll(async () => {
    const contactos = Object.values(c);
    await prisma.indiceValor.deleteMany({ where: { indice: 'icl', fecha: { in: [new Date(ICL_BASE), new Date(ICL_AUMENTO)] } } });
    await prisma.alquilerCondicionEconomica.deleteMany({ where: { alquiler: { contrato: { propiedadId } } } });
    await prisma.alquiler.deleteMany({ where: { contrato: { propiedadId } } });
    await prisma.contratoParte.deleteMany({ where: { contrato: { propiedadId } } });
    await prisma.contrato.deleteMany({ where: { propiedadId } });
    await prisma.titularidad.deleteMany({ where: { propiedadId } });
    await prisma.asignacionRol.deleteMany({ where: { contactoId: { in: contactos } } });
    await prisma.propiedad.deleteMany({ where: { id: propiedadId } });
    await prisma.contacto.deleteMany({ where: { id: { in: contactos } } });
    await prisma.$disconnect();
    await app.close();
  });

  it('alquiler con ICL cada 6 meses', async () => {
    const res = await agente.post('/api/contratos').send({
      tipoContrato: 'LOCACION',
      propiedadId,
      fechaFirma: '2025-01-01',
      fechaInicio: '2025-01-01',
      fechaFin: '2033-12-31',
      comisionTipo: 'NINGUNA',
      partes: [
        { contactoId: c.duena, rolCodigo: 'propietario' },
        { contactoId: c.inquilino, rolCodigo: 'inquilino' },
      ],
    });
    expect(res.status).toBe(201);
    contratoId = res.body.id;
    const alq = await agente
      .post(`/api/contratos/${contratoId}/alquiler`)
      .send({ monto: 500000, monedaCodigo: 'ARS', indiceActualizacionCodigo: 'icl', diaVencimiento: 10, frecuenciaAjusteMeses: 6 });
    expect(alq.status).toBe(201);
    expect(alq.body.condicionesEconomicas[0]).toMatchObject({ frecuenciaAjusteMeses: 6 });
    // El monto vigente empieza en la fecha base de los índices de prueba.
    await prisma.alquilerCondicionEconomica.updateMany({ where: { alquilerId: alq.body.id }, data: { vigenteDesde: new Date(ICL_BASE) } });
  });

  it('cargar un índice a mano es de administración', async () => {
    expect((await agente.post('/api/indices').send({ indice: 'icl', fecha: ICL_BASE, valor: 20 })).status).toBe(403);
    expect((await admin.post('/api/indices').send({ indice: 'icl', fecha: ICL_BASE, valor: 20 })).status).toBe(201);
    expect((await admin.post('/api/indices').send({ indice: 'icl', fecha: ICL_AUMENTO, valor: 24 })).status).toBe(201);
  });

  it('propone el aumento con el ICL y se confirma: nace una condición nueva y la anterior queda en el historial', async () => {
    const prop = await agente.get(`/api/contratos/${contratoId}/alquiler/aumento`);
    expect(prop.status).toBe(200);
    expect(prop.body).toMatchObject({ fechaAjuste: ICL_AUMENTO, propuesta: { ok: true, montoNuevo: 600000, variacionPct: 20 } });

    const ok = await agente.post(`/api/contratos/${contratoId}/alquiler/aumentos`).send({ fecha: ICL_AUMENTO, monto: 600000 });
    expect(ok.status).toBe(201);
    expect(ok.body.ajusteDetalle).toContain('ICL');
    expect(ok.body.ajusteDetalle).not.toContain('a mano');

    const alquiler = await agente.get(`/api/contratos/${contratoId}/alquiler`);
    const condiciones = alquiler.body.condicionesEconomicas as { monto: string; vigenteHasta: string | null }[];
    expect(condiciones).toHaveLength(2);
    expect(condiciones.find((x) => !x.vigenteHasta)?.monto).toBe('600000');

    // El siguiente: 6 meses después del nuevo monto; sin valor del ICL todavía → avisa qué falta.
    const siguiente = await agente.get(`/api/contratos/${contratoId}/alquiler/aumento`);
    expect(siguiente.body).toMatchObject({ fechaAjuste: '2032-03-01', propuesta: { ok: false } });
  });

  it('pasar a porcentaje fijo cada 3 meses', async () => {
    expect(
      (await agente.patch(`/api/contratos/${contratoId}/alquiler/aumentos`).send({ indiceCodigo: 'porcentaje_fijo', frecuenciaMeses: 3 })).status,
    ).toBe(400);
    const res = await agente
      .patch(`/api/contratos/${contratoId}/alquiler/aumentos`)
      .send({ indiceCodigo: 'porcentaje_fijo', frecuenciaMeses: 3, porcentaje: 10 });
    expect(res.status).toBe(200);
    const prop = await agente.get(`/api/contratos/${contratoId}/alquiler/aumento`);
    expect(prop.body).toMatchObject({ fechaAjuste: '2031-12-01', propuesta: { ok: true, montoNuevo: 660000 } });
  });

  it('una compraventa pasa la titularidad a los compradores en partes iguales, recién cuando está completa', async () => {
    const incompleta = await agente.post('/api/contratos').send({
      tipoContrato: 'VENTA',
      propiedadId,
      fechaFirma: hoy,
      comisionTipo: 'NINGUNA',
      partes: [{ contactoId: c.duena, rolCodigo: 'vendedor' }],
    });
    expect(incompleta.status).toBe(201);
    expect(await prisma.titularidad.count({ where: { propiedadId, contactoId: c.duena, vigenteHasta: null } })).toBe(1);

    const partes = [
      { contactoId: c.duena, rolCodigo: 'vendedor' },
      { contactoId: c.comprador1, rolCodigo: 'comprador' },
      { contactoId: c.comprador2, rolCodigo: 'comprador' },
    ];
    const ruta = `/api/contratos/${incompleta.body.id}`;
    expect((await agente.patch(ruta).send({ partes })).status).toBe(200);
    // Volver a editarla no la transfiere otra vez ni se queja del vendedor, que ya no es titular.
    expect((await agente.patch(ruta).send({ partes })).status).toBe(200);
    const vigentes = await prisma.titularidad.findMany({ where: { propiedadId, vigenteHasta: null } });
    expect(vigentes.map((t) => [t.contactoId, t.porcentaje.toString()]).sort()).toEqual(
      [
        [c.comprador1, '50'],
        [c.comprador2, '50'],
      ].sort(),
    );
    const propietario = await valor('rol_contacto', 'propietario');
    expect(await prisma.asignacionRol.count({ where: { contactoId: c.comprador1, rolId: propietario, vigenteHasta: null } })).toBe(1);
  });

  it('eliminar el alquiler: solo administradores; el contrato queda', async () => {
    const ruta = `/api/contratos/${contratoId}/alquiler`;
    expect((await agente.delete(ruta)).status).toBe(403);
    expect((await admin.delete(ruta)).status).toBe(200);
    expect((await agente.get(ruta)).status).toBe(404);
    expect((await agente.get(`/api/contratos/${contratoId}`)).status).toBe(200);
    expect((await admin.delete(ruta)).status).toBe(404);
  });
});

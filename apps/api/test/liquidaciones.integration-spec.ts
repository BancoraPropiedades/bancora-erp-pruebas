import type { INestApplication } from '@nestjs/common';
import { FinancieroModule } from '@domains/financiero/financiero.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Liquidaciones (2026-10-10) por HTTP real contra Postgres real: generación
 * mensual en lote, co-titularidad, comisión del contrato, gastos (incluido
 * el que pagó el propio propietario, que no se descuenta), conversión de
 * moneda, cierre inmutable, pago al propietario (egreso de Tesorería) y permisos.
 */
describe('Financiero — Liquidaciones (integración HTTP real)', () => {
  const RUN = `TEST-LIQ-${Date.now()}`;
  const inicio = new Date();
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let actorId: string;
  let propiedadId: string;
  let propiedadSinTitularId: string;
  let propiedadDuenoNuevoId: string;
  const contactos: Record<'ana' | 'beto', string> = { ana: '', beto: '' };
  const carteras: Record<'pesos' | 'pesosVacia' | 'dolares' | 'personal', string> = { pesos: '', pesosVacia: '', dolares: '', personal: '' };

  const valor = async (tipo: string, codigo: string) =>
    (await prisma.catalogoValor.findFirstOrThrow({ where: { codigo, catalogoTipo: { codigo: tipo } } })).id;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([FinancieroModule]));
    const usuarios = await usuariosSeed(prisma);
    actorId = usuarios.admin.id;
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);

    const [tipoCasa, dni, ars, usd, canon, transferencia, mantenimiento] = await Promise.all([
      valor('tipo_propiedad', 'casa'),
      valor('tipo_documento', 'DNI'),
      valor('moneda', 'ARS'),
      valor('moneda', 'USD'),
      valor('concepto_cobranza', 'canon'),
      valor('metodo_pago', 'transferencia'),
      valor('categoria_movimiento_financiero', 'mantenimiento'),
    ]);
    const propiedad = await prisma.propiedad.create({
      data: { tipoPropiedadId: tipoCasa, direccionCalle: `${RUN} Liquidable`, direccionAltura: '100' },
    });
    propiedadId = propiedad.id;
    propiedadSinTitularId = (
      await prisma.propiedad.create({ data: { tipoPropiedadId: tipoCasa, direccionCalle: `${RUN} Sin titular`, direccionAltura: '1' } })
    ).id;

    for (const [clave, nombre] of [['ana', 'Ana'], ['beto', 'Beto']] as const) {
      const c = await prisma.contacto.create({
        data: { tipoPersona: 'FISICA', tipoDocumentoId: dni, numeroDocumento: `${RUN}-${clave}`, nombreCompleto: `${RUN} ${nombre}` },
      });
      contactos[clave] = c.id;
      // Co-titularidad 60/40, vigente desde antes del mes.
      await prisma.titularidad.create({
        data: { propiedadId, contactoId: c.id, porcentaje: clave === 'ana' ? 60 : 40, vigenteDesde: new Date('2026-01-01') },
      });
    }
    const contrato = await prisma.contrato.create({
      data: { tipoContrato: 'LOCACION', propiedadId, fechaFirma: new Date('2026-01-01'), fechaInicio: new Date('2026-01-01'), comisionPorcentaje: 10 },
    });
    // Septiembre: alquiler en pesos + expensas cobradas en dólares; gastos: uno de Bancora, uno del propio propietario.
    const cobranza = (importe: number, monedaId: string) =>
      prisma.cobranza.create({
        data: {
          contratoId: contrato.id,
          importe,
          monedaId,
          fechaCobro: new Date('2026-09-05'),
          periodoDevengado: new Date('2026-09-01'),
          conceptoId: canon,
          metodoPagoId: transferencia,
          responsableId: actorId,
        },
      });
    await cobranza(1000000, ars);
    await cobranza(100, usd);
    const gasto = (importe: number, pagador: 'BANCORA' | 'PROPIETARIO') =>
      prisma.gasto.create({
        data: {
          propiedadId,
          fecha: new Date('2026-09-10'),
          categoriaId: mantenimiento,
          importe,
          monedaId: ars,
          porcentajeResponsablePropietario: 100,
          pagador,
          responsableId: actorId,
        },
      });
    await gasto(50000, 'BANCORA');
    await gasto(20000, 'PROPIETARIO');
    // Propiedad cuyo único dueño se cargó a mitad de mes (sin nadie antes): se liquida igual.
    propiedadDuenoNuevoId = (
      await prisma.propiedad.create({ data: { tipoPropiedadId: tipoCasa, direccionCalle: `${RUN} Dueño nuevo`, direccionAltura: '2' } })
    ).id;
    await prisma.titularidad.create({
      data: { propiedadId: propiedadDuenoNuevoId, contactoId: contactos.ana, porcentaje: 100, vigenteDesde: new Date('2026-09-15') },
    });
    await prisma.gasto.create({
      data: { propiedadId: propiedadDuenoNuevoId, fecha: new Date('2026-09-20'), importe: 500, monedaId: ars, porcentajeResponsablePropietario: 100, pagador: 'BANCORA', responsableId: actorId },
    });
    // Carteras para pagar: una en pesos con saldo, otra en pesos vacía y una en dólares.
    const caja = await valor('tipo_cartera', 'caja');
    for (const [clave, monedaId] of [['pesos', ars], ['pesosVacia', ars], ['dolares', usd]] as const) {
      carteras[clave] = (await prisma.cartera.create({ data: { ambito: 'EMPRESARIAL', tipoId: caja, monedaId, nombre: `${RUN} ${clave}` } })).id;
    }
    carteras.personal = (
      await prisma.cartera.create({ data: { ambito: 'PERSONAL', contactoId: contactos.ana, tipoId: caja, monedaId: ars, nombre: `${RUN} personal` } })
    ).id;
    await prisma.movimientoFinanciero.create({
      data: { tipo: 'INGRESO', importe: 1000000, monedaId: ars, fecha: new Date('2026-09-01'), carteraDestinoId: carteras.personal, responsableId: actorId },
    });
    await prisma.movimientoFinanciero.create({
      data: { tipo: 'INGRESO', importe: 1000000, monedaId: ars, fecha: new Date('2026-09-01'), carteraDestinoId: carteras.pesos, responsableId: actorId },
    });
    // Un gasto en la propiedad sin titular, para que aparezca como omitida.
    await prisma.gasto.create({
      data: {
        propiedadId: propiedadSinTitularId,
        fecha: new Date('2026-09-11'),
        importe: 1000,
        monedaId: ars,
        porcentajeResponsablePropietario: 100,
        pagador: 'BANCORA',
        responsableId: actorId,
      },
    });
  }, 30_000);

  afterAll(async () => {
    const ids = [propiedadId, propiedadSinTitularId, propiedadDuenoNuevoId];
    // La generación en lote también arma borradores de otras propiedades con movimientos en el mes: se borran todos los de esta corrida.
    await prisma.liquidacion.deleteMany({ where: { OR: [{ propiedadId: { in: ids } }, { createdAt: { gte: inicio } }] } });
    const carteraIds = Object.values(carteras).filter(Boolean);
    await prisma.movimientoFinanciero.deleteMany({ where: { OR: [{ carteraOrigenId: { in: carteraIds } }, { carteraDestinoId: { in: carteraIds } }] } });
    await prisma.cartera.deleteMany({ where: { id: { in: carteraIds } } });
    await prisma.gasto.deleteMany({ where: { propiedadId: { in: ids } } });
    await prisma.cobranza.deleteMany({ where: { contrato: { propiedadId } } });
    await prisma.contrato.deleteMany({ where: { propiedadId } });
    await prisma.titularidad.deleteMany({ where: { propiedadId: { in: ids } } });
    await prisma.contacto.deleteMany({ where: { numeroDocumento: { startsWith: RUN } } });
    await prisma.propiedad.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
    await app.close();
  });

  const deAna = async () => {
    const lista = await admin.get('/api/financiero/liquidaciones').query({ anio: 2026, mes: 9, propiedadId });
    return (lista.body as { id: string; contactoId: string }[]).find((l) => l.contactoId === contactos.ana)!;
  };

  it('solo administración la usa', async () => {
    expect((await anonimo(app).get('/api/financiero/liquidaciones')).status).toBe(401);
    expect((await agente.get('/api/financiero/liquidaciones')).status).toBe(403);
    expect((await agente.post('/api/financiero/liquidaciones/generar').send({ anio: 2026, mes: 9 })).status).toBe(403);
  });

  it('genera el mes en lote: una por titular, y avisa la propiedad sin propietarios', async () => {
    const res = await admin.post('/api/financiero/liquidaciones/generar').send({ anio: 2026, mes: 9 });
    expect(res.status).toBe(200);
    expect(res.body.periodo).toBe('2026-09');
    const lista = await admin.get('/api/financiero/liquidaciones').query({ anio: 2026, mes: 9, propiedadId });
    expect(lista.body).toHaveLength(2);
    const omitidas = res.body.omitidas.map((o: { propiedadId: string }) => o.propiedadId);
    expect(omitidas).toContain(propiedadSinTitularId);
    expect(omitidas).not.toContain(propiedadDuenoNuevoId);
    const delDuenoNuevo = await admin.get('/api/financiero/liquidaciones').query({ anio: 2026, mes: 9, propiedadId: propiedadDuenoNuevoId });
    expect(delDuenoNuevo.body).toHaveLength(1);
  });

  it('en pesos y sin tipo de cambio: calcula lo que puede y no deja cerrar', async () => {
    const { id } = await deAna();
    const detalle = (await admin.get(`/api/financiero/liquidaciones/${id}`)).body;
    expect(detalle.moneda.codigo).toBe('ARS');
    expect(detalle.faltaTipoCambio).toBe(true);
    // Ana 60%: bruto 600.000 (sin los USD), comisión 10% = 60.000, gasto de Bancora 30.000; el que pagó el propietario no descuenta.
    expect(detalle.totalBruto).toBe('600000');
    expect(detalle.comision).toBe('60000');
    expect(detalle.totalGastos).toBe('30000');
    expect(detalle.gastos.map((g: { seDescuenta: boolean }) => g.seDescuenta).sort()).toEqual([false, true]);
    expect((await admin.post(`/api/financiero/liquidaciones/${id}/cerrar`)).status).toBe(400);
  });

  it('con tipo de cambio convierte los dólares y se puede cerrar; cerrada ya no cambia', async () => {
    const { id } = await deAna();
    const conTc = await admin.patch(`/api/financiero/liquidaciones/${id}`).send({ tipoCambio: 1200 });
    expect(conTc.status).toBe(200);
    // 1.000.000 + 100 USD × 1.200 = 1.120.000 → 60% = 672.000; comisión 67.200; neto 672.000 − 30.000 − 67.200.
    expect(conTc.body).toMatchObject({ faltaTipoCambio: false, totalBruto: '672000', comision: '67200', totalNeto: '574800' });

    const cerrada = await admin.post(`/api/financiero/liquidaciones/${id}/cerrar`);
    expect(cerrada.status).toBe(200);
    expect(cerrada.body.estado).toBe('CERRADA');

    expect((await admin.patch(`/api/financiero/liquidaciones/${id}`).send({ tipoCambio: 1500 })).status).toBe(409);
    expect((await admin.delete(`/api/financiero/liquidaciones/${id}`)).status).toBe(409);
    // Regenerar el mes no la toca.
    const regenerar = await admin.post('/api/financiero/liquidaciones/generar').send({ anio: 2026, mes: 9, propiedadId });
    expect(regenerar.body).toMatchObject({ yaCerradas: 1, actualizadas: 1 });
    expect((await admin.get(`/api/financiero/liquidaciones/${id}`)).body.totalNeto).toBe('574800');
  });

  it('pagar una cerrada genera el egreso desde una cartera en su moneda, una sola vez', async () => {
    const { id } = await deAna();
    const pagar = (body: object) => admin.post(`/api/financiero/liquidaciones/${id}/pagar`).send(body);
    expect((await agente.post(`/api/financiero/liquidaciones/${id}/pagar`).send({ fecha: '2026-10-05', carteraOrigenId: carteras.pesos })).status).toBe(403);
    expect((await pagar({ fecha: '2026-10-05' })).status).toBe(400);
    expect((await pagar({ fecha: '2026-10-05', carteraOrigenId: carteras.dolares })).status).toBe(400);
    expect((await pagar({ fecha: '2026-10-05', carteraOrigenId: carteras.personal })).status).toBe(400);
    expect((await pagar({ fecha: '2026-10-05', carteraOrigenId: carteras.pesosVacia })).status).toBe(422);
    expect((await admin.get(`/api/financiero/liquidaciones/${id}`)).body.estado).toBe('CERRADA');

    const pagada = await pagar({ fecha: '2026-10-05', carteraOrigenId: carteras.pesos });
    expect(pagada.status).toBe(200);
    expect(pagada.body).toMatchObject({ estado: 'PAGADA', movimiento: { importe: '574800', carteraOrigen: { id: carteras.pesos } } });
    expect(pagada.body.pagadaAt).toBeTruthy();
    const egreso = await prisma.movimientoFinanciero.findUniqueOrThrow({ where: { id: pagada.body.movimiento.id }, include: { categoria: true } });
    expect(egreso).toMatchObject({ tipo: 'EGRESO', contactoId: contactos.ana, propiedadId });
    expect(egreso.categoria?.codigo).toBe('liquidacion_propietario');

    expect((await pagar({ fecha: '2026-10-05', carteraOrigenId: carteras.pesos })).status).toBe(409);
  });

  it('un borrador no se paga, y una cerrada con neto negativo queda saldada sin egreso', async () => {
    const borrador = await admin.get('/api/financiero/liquidaciones').query({ anio: 2026, mes: 9, propiedadId, estado: 'BORRADOR' });
    expect((await admin.post(`/api/financiero/liquidaciones/${borrador.body[0].id}/pagar`).send({ fecha: '2026-10-05' })).status).toBe(409);

    const [delDuenoNuevo] = (await admin.get('/api/financiero/liquidaciones').query({ anio: 2026, mes: 9, propiedadId: propiedadDuenoNuevoId })).body;
    expect((await admin.post(`/api/financiero/liquidaciones/${delDuenoNuevo.id}/cerrar`)).status).toBe(200);
    const saldada = await admin.post(`/api/financiero/liquidaciones/${delDuenoNuevo.id}/pagar`).send({ fecha: '2026-10-05' });
    expect(saldada.status).toBe(200);
    expect(saldada.body).toMatchObject({ estado: 'PAGADA', totalNeto: '-500', movimiento: null });
  });

  it('un borrador se puede descartar', async () => {
    const lista = await admin.get('/api/financiero/liquidaciones').query({ anio: 2026, mes: 9, propiedadId, estado: 'BORRADOR' });
    expect(lista.body).toHaveLength(1);
    expect((await admin.delete(`/api/financiero/liquidaciones/${lista.body[0].id}`)).status).toBe(204);
  });
});

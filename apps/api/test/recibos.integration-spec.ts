import type { INestApplication } from '@nestjs/common';
import { FinancieroModule } from '@domains/financiero/financiero.module';
import { OperacionInmobiliariaModule } from '@domains/operacion-inmobiliaria/operacion-inmobiliaria.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Recibos (2026-12-14) por HTTP real: sugerencias, borrador → emitido →
 * cobrado → anulado, numeración, plata en la caja, cuotas de "Por cobrar" y
 * liquidaciones.
 */
describe('Financiero — Recibos (integración HTTP real)', () => {
  const RUN = `TEST-REC-${Date.now()}`;
  const API = '/api/financiero/recibos';
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let propiedadId: string;
  let contratoId: string;
  const c: Record<string, string> = {};
  const cajas: Record<string, string> = {};

  const valor = async (tipo: string, codigo: string) =>
    (await prisma.catalogoValor.findFirstOrThrow({ where: { codigo, catalogoTipo: { codigo: tipo } } })).id;
  const saldo = async (caja: string) => Number((await admin.get(`/api/financiero/carteras/${caja}`)).body.saldo);

  interface Sugerencia {
    conceptoCodigo: string;
    descripcion: string | null;
    periodo: string;
    importe: number;
    monedaCodigo: string;
    cobroProgramadoId: string | null;
    enRecibo: number | null;
  }
  const sugeridos = async (mes = '2026-11'): Promise<Sugerencia[]> => {
    const res = await admin.get(`${API}/sugerencias`).query({ propiedadId, mes });
    expect(res.status).toBe(200);
    expect(res.body.contratos[0]).toMatchObject({ id: contratoId, conAlquiler: true });
    expect(res.body.contratos[0].pagadores[0]).toMatchObject({ id: c.inquilino, rol: 'Inquilino' });
    return res.body.contratos[0].items;
  };
  const item = (s: Sugerencia) => ({
    conceptoCodigo: s.conceptoCodigo,
    descripcion: s.descripcion ?? undefined,
    periodo: s.periodo,
    importe: s.importe,
    cobroProgramadoId: s.cobroProgramadoId ?? undefined,
  });
  const recibo = (items: object[], extra: object = {}) => ({
    fecha: '2026-11-05',
    propiedadId,
    contratoId,
    contactoId: c.inquilino,
    monedaCodigo: 'ARS',
    items,
    ...extra,
  });
  const cobro = (carteraId: string) => ({ fechaCobro: '2026-11-05', carteraId, metodoPagoCodigo: 'transferencia' });

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([FinancieroModule, OperacionInmobiliariaModule]));
    const usuarios = await usuariosSeed(prisma);
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);
    const [dni, ars, usd, caja] = await Promise.all([
      valor('tipo_documento', 'DNI'),
      valor('moneda', 'ARS'),
      valor('moneda', 'USD'),
      valor('tipo_cartera', 'caja'),
    ]);
    for (const nombre of ['duena', 'inquilino']) {
      c[nombre] = (
        await prisma.contacto.create({
          data: { tipoPersona: 'FISICA', tipoDocumentoId: dni, numeroDocumento: `${RUN}-${nombre}`, nombreCompleto: `${RUN} ${nombre}` },
        })
      ).id;
    }
    propiedadId = (
      await prisma.propiedad.create({
        data: {
          tipoPropiedadId: await valor('tipo_propiedad', 'departamento'),
          direccionCalle: `${RUN} Morel`,
          direccionAltura: '1',
          pagaExpensas: true,
          expensasMonto: 50000,
          expensasMonedaId: ars,
        },
      })
    ).id;
    await prisma.titularidad.create({ data: { propiedadId, contactoId: c.duena!, porcentaje: 100, vigenteDesde: new Date('2026-01-01') } });
    for (const [clave, monedaId] of [['pesos', ars], ['dolares', usd]] as const)
      cajas[clave] = (await prisma.cartera.create({ data: { ambito: 'EMPRESARIAL', tipoId: caja, monedaId, nombre: `${RUN} ${clave}` } })).id;

    const contrato = await agente.post('/api/contratos').send({
      tipoContrato: 'LOCACION',
      propiedadId,
      fechaFirma: '2026-10-01',
      fechaInicio: '2026-10-01',
      comisionPorcentaje: 10,
      partes: [
        { contactoId: c.duena, rolCodigo: 'propietario' },
        { contactoId: c.inquilino, rolCodigo: 'inquilino' },
      ],
      honorarios: [{ contactoId: c.inquilino, importe: 300000, monedaCodigo: 'ARS', cuotas: 2, primerVencimiento: '2026-11-10' }],
    });
    expect(contrato.status).toBe(201);
    contratoId = contrato.body.id;
    // Directo a la base: el alquiler no depende de qué día corra el test.
    await prisma.alquiler.create({
      data: { contratoId, condicionesEconomicas: { create: { monto: 1000000.5, monedaId: ars, diaVencimiento: 10, vigenteDesde: new Date('2026-10-01') } } },
    });
  }, 30_000);

  afterAll(async () => {
    const carteras = Object.values(cajas);
    await prisma.recibo.deleteMany({ where: { OR: [{ propiedadId }, { pagadorNombre: { startsWith: RUN } }] } });
    await prisma.liquidacion.deleteMany({ where: { propiedadId } });
    await prisma.cobroProgramado.deleteMany({ where: { contratoId } });
    await prisma.movimientoFinanciero.deleteMany({
      where: { OR: [{ carteraOrigenId: { in: carteras } }, { carteraDestinoId: { in: carteras } }], ajustaMovimientoId: { not: null } },
    });
    await prisma.movimientoFinanciero.deleteMany({ where: { OR: [{ carteraOrigenId: { in: carteras } }, { carteraDestinoId: { in: carteras } }] } });
    await prisma.cobranza.deleteMany({ where: { OR: [{ contratoId }, { alquiler: { contratoId } }] } });
    await prisma.cartera.deleteMany({ where: { id: { in: carteras } } });
    await prisma.alquilerCondicionEconomica.deleteMany({ where: { alquiler: { contratoId } } });
    await prisma.alquiler.deleteMany({ where: { contratoId } });
    await prisma.contratoParte.deleteMany({ where: { contratoId } });
    await prisma.contrato.deleteMany({ where: { id: contratoId } });
    await prisma.titularidad.deleteMany({ where: { propiedadId } });
    await prisma.asignacionRol.deleteMany({ where: { contactoId: { in: Object.values(c) } } });
    await prisma.propiedad.deleteMany({ where: { id: propiedadId } });
    await prisma.contacto.deleteMany({ where: { id: { in: Object.values(c) } } });
    await prisma.$disconnect();
    await app.close();
  });

  it('un agente no entra', async () => {
    expect((await agente.get(API)).status).toBe(403);
    expect((await agente.post(API).send(recibo([]))).status).toBe(403);
  });

  it('sugiere el alquiler del mes, las expensas y las cuotas pendientes', async () => {
    const items = await sugeridos();
    expect(items.map((i) => [i.conceptoCodigo, i.importe])).toEqual([
      ['canon', 1000000.5],
      ['expensas', 50000],
      ['comision', 150000],
      ['comision', 150000],
    ]);
  });

  it('borrador → cobrado → anulado: mueve la caja, salda la cuota y después deja todo como estaba', async () => {
    const [canon, , cuota] = await sugeridos();
    const creado = await admin.post(API).send(recibo([item(canon!)]));
    expect(creado.status).toBe(201);
    expect(creado.body).toMatchObject({ estado: 'BORRADOR', numero: null, pagadorNombre: `${RUN} inquilino` });
    const ruta = `${API}/${creado.body.id}`;

    const editado = await admin.put(ruta).send(recibo([item(canon!), item(cuota!)]));
    expect(editado.status).toBe(200);
    expect(Number(editado.body.total)).toBe(1150000.5);

    // La caja en dólares no sirve para un recibo en pesos, y no queda nada a medias.
    expect((await admin.post(`${ruta}/cobrar`).send(cobro(cajas.dolares!))).status).toBe(400);
    expect((await admin.get(ruta)).body).toMatchObject({ estado: 'BORRADOR', numero: null });

    const cobrado = await admin.post(`${ruta}/cobrar`).send(cobro(cajas.pesos!));
    expect(cobrado.status).toBe(201);
    expect(cobrado.body.estado).toBe('COBRADO');
    expect(cobrado.body.numero).toBeGreaterThan(0);
    expect(cobrado.body.items[1].cobroProgramado.estado).toBe('COBRADO');
    expect(await saldo(cajas.pesos!)).toBe(1150000.5);
    expect((await admin.post(`${ruta}/cobrar`).send(cobro(cajas.pesos!))).status).toBe(409);
    expect((await admin.put(ruta).send(recibo([item(canon!)]))).status).toBe(409);
    expect((await admin.delete(ruta)).status).toBe(409);
    // Ya no se sugiere lo pagado.
    expect((await sugeridos()).map((i) => i.conceptoCodigo)).toEqual(['expensas', 'comision']);

    expect((await admin.post(`${ruta}/anular`).send({ motivo: ' ' })).status).toBe(400);
    const anulado = await admin.post(`${ruta}/anular`).send({ motivo: 'Transferencia rechazada' });
    expect(anulado.status).toBe(201);
    expect(anulado.body).toMatchObject({ estado: 'ANULADO', numero: cobrado.body.numero });
    expect(await saldo(cajas.pesos!)).toBe(0);
    expect((await sugeridos()).map((i) => i.conceptoCodigo)).toEqual(['canon', 'expensas', 'comision', 'comision']);
  });

  it('el número es correlativo aunque se emitan a la vez; un borrador se descarta', async () => {
    const otro = (n: number) =>
      admin.post(API).send({
        fecha: '2026-11-06',
        pagadorNombre: `${RUN} tercero`,
        monedaCodigo: 'ARS',
        items: [{ conceptoCodigo: 'otro', descripcion: `Llaves ${n}`, periodo: '2026-11-01', importe: 1000 }],
      });
    const [a, b, d] = [await otro(1), await otro(2), await otro(3)];
    expect((await admin.delete(`${API}/${d.body.id}`)).status).toBe(204);
    const emitidos = await Promise.all([a, b].map((r) => admin.post(`${API}/${r.body.id}/emitir`)));
    expect(emitidos.map((r) => r.status)).toEqual([201, 201]);
    const [x, y] = emitidos.map((r) => r.body.numero as number).sort((p, q) => p - q);
    expect(y! - x!).toBe(1);

    // Sin contrato: entra la plata a la caja, sin cobranza.
    const cobrado = await admin.post(`${API}/${a.body.id}/cobrar`).send(cobro(cajas.pesos!));
    expect(cobrado.status).toBe(201);
    expect(cobrado.body.items[0]).toMatchObject({ cobranzaId: null, movimientoId: expect.any(String) });
    expect(await saldo(cajas.pesos!)).toBe(1000);
  });

  it('una cuota ya cobrada por otro lado no se cobra de nuevo', async () => {
    const cuota = (await sugeridos()).find((i) => i.cobroProgramadoId)!;
    const creado = await admin.post(API).send(recibo([item(cuota)]));
    const ruta = `${API}/${creado.body.id}`;
    expect((await admin.post(API).send(recibo([{ ...item(cuota), importe: 10 }]))).status).toBe(400);
    const emitido = await admin.post(`${ruta}/emitir`);
    expect((await sugeridos()).find((i) => i.cobroProgramadoId === cuota.cobroProgramadoId)?.enRecibo).toBe(emitido.body.numero);

    const antes = await saldo(cajas.pesos!);
    const directo = await admin
      .post(`/api/financiero/cobros-programados/${cuota.cobroProgramadoId}/cobrar`)
      .send({ carteraDestinoId: cajas.pesos, fechaCobro: '2026-11-07', metodoPagoCodigo: 'efectivo' });
    expect(directo.status).toBe(201);
    expect((await admin.post(`${ruta}/cobrar`).send(cobro(cajas.pesos!))).status).toBe(409);
    expect(await saldo(cajas.pesos!)).toBe(antes + 150000);
  });

  it('lo anulado no va a la liquidación, y lo liquidado no se anula', async () => {
    const canon = (await sugeridos()).find((i) => i.conceptoCodigo === 'canon')!;
    const creado = await admin.post(API).send(recibo([item(canon)]));
    const ruta = `${API}/${creado.body.id}`;
    expect((await admin.post(`${ruta}/cobrar`).send(cobro(cajas.pesos!))).status).toBe(201);

    expect((await admin.post('/api/financiero/liquidaciones/generar').send({ anio: 2026, mes: 11, propiedadId })).status).toBe(200);
    const [liq] = (await admin.get('/api/financiero/liquidaciones').query({ anio: 2026, mes: 11, propiedadId })).body;
    // Solo este canon: el del recibo anulado no cuenta, ni la comisión de la operación.
    expect(Number(liq.totalBruto)).toBe(1000000.5);
    const cerrar = await admin.post(`/api/financiero/liquidaciones/${liq.id}/cerrar`);
    expect(cerrar.status).toBeLessThan(300);
    const anular = await admin.post(`${ruta}/anular`).send({ motivo: 'Error' });
    expect(anular.status).toBe(409);
    expect(anular.body.message).toContain('liquidación');
  });
});

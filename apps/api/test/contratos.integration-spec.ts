import type { INestApplication } from '@nestjs/common';
import { ComercialModule } from '@domains/comercial/comercial.module';
import { FinancieroModule } from '@domains/financiero/financiero.module';
import { OperacionInmobiliariaModule } from '@domains/operacion-inmobiliaria/operacion-inmobiliaria.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Contratos (2026-12-02), por HTTP real: el caso "Morel 8035, 2" (propietario
 * cargado hoy en el panel, contrato firmado antes), comisión fija, varios
 * inquilinos y garantes, edición del contrato y edición de propietarios
 * (solo administradores).
 */
describe('Contratos y propietarios (integración HTTP real)', () => {
  const RUN = `TEST-CTR-${Date.now()}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let propiedadId: string;
  const c: Record<string, string> = {};
  let contratoId: string;
  let carteraId: string;

  const valor = async (tipo: string, codigo: string) =>
    (
      await prisma.catalogoValor.findFirstOrThrow({
        where: { codigo, catalogoTipo: { codigo: tipo } },
      })
    ).id;
  const hoy = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([ComercialModule, OperacionInmobiliariaModule, FinancieroModule]));
    const usuarios = await usuariosSeed(prisma);
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);
    const dni = await valor('tipo_documento', 'DNI');
    for (const nombre of [
      'duena',
      'inquilino1',
      'inquilino2',
      'garante1',
      'garante2',
      'otroDueno',
    ]) {
      c[nombre] = (
        await prisma.contacto.create({
          data: {
            tipoPersona: 'FISICA',
            tipoDocumentoId: dni,
            numeroDocumento: `${RUN}-${nombre}`,
            nombreCompleto: `${RUN} ${nombre}`,
          },
        })
      ).id;
    }
    propiedadId = (
      await prisma.propiedad.create({
        data: {
          tipoPropiedadId: await valor('tipo_propiedad', 'departamento'),
          direccionCalle: `${RUN} Morel`,
          direccionAltura: '8035',
        },
      })
    ).id;
  }, 30_000);

  afterAll(async () => {
    const contactos = Object.values(c);
    const cobranzas = await prisma.cobranza.findMany({ where: { contrato: { propiedadId } }, select: { id: true } });
    await prisma.cobroProgramado.deleteMany({ where: { contrato: { propiedadId } } });
    await prisma.movimientoFinanciero.deleteMany({ where: { cobranzaId: { in: cobranzas.map((x) => x.id) } } });
    await prisma.cobranza.deleteMany({ where: { contrato: { propiedadId } } });
    if (carteraId) await prisma.cartera.deleteMany({ where: { id: carteraId } });
    await prisma.contratoParte.deleteMany({ where: { contrato: { propiedadId } } });
    await prisma.contrato.deleteMany({ where: { propiedadId } });
    await prisma.titularidad.deleteMany({ where: { propiedadId } });
    await prisma.asignacionRol.deleteMany({ where: { contactoId: { in: contactos } } });
    await prisma.propiedad.deleteMany({ where: { id: propiedadId } });
    await prisma.contacto.deleteMany({ where: { id: { in: contactos } } });
    await prisma.$disconnect();
    await app.close();
  });

  it('el primer propietario lo carga cualquiera, con fecha de hoy', async () => {
    const res = await agente
      .post('/api/titularidades')
      .send({ propiedadId, contactoId: c.duena, porcentaje: 100 });
    expect(res.status).toBe(201);
  });

  it('caso Morel: contrato firmado antes de cargar al propietario → se guarda igual', async () => {
    const res = await agente.post('/api/contratos').send({
      tipoContrato: 'LOCACION',
      propiedadId,
      fechaFirma: '2025-03-01',
      fechaInicio: '2025-03-01',
      fechaFin: '2028-02-29',
      comisionTipo: 'FIJA',
      comisionMonto: 50000,
      comisionMonedaCodigo: 'ARS',
      partes: [
        { contactoId: c.duena, rolCodigo: 'propietario' },
        { contactoId: c.inquilino1, rolCodigo: 'inquilino' },
        { contactoId: c.inquilino2, rolCodigo: 'inquilino' },
        { contactoId: c.garante1, rolCodigo: 'garante' },
      ],
    });
    expect(res.status).toBe(201);
    contratoId = res.body.id;
    expect(res.body).toMatchObject({
      comisionTipo: 'FIJA',
      comisionMonto: '50000',
      comisionMoneda: { codigo: 'ARS' },
    });
    expect(
      res.body.partes.filter(
        (p: { rolEnContrato: { codigo: string } }) => p.rolEnContrato.codigo === 'inquilino',
      ),
    ).toHaveLength(2);
  });

  it('un propietario que no es titular se rechaza con su nombre, no con su id', async () => {
    const res = await agente.post('/api/contratos').send({
      tipoContrato: 'LOCACION',
      propiedadId,
      fechaFirma: hoy,
      comisionTipo: 'NINGUNA',
      partes: [
        { contactoId: c.otroDueno, rolCodigo: 'propietario' },
        { contactoId: c.inquilino1, rolCodigo: 'inquilino' },
      ],
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain(`${RUN} otroDueno`);
    expect(res.body.message).not.toContain(c.otroDueno);
  });

  it('una locación sin comisión elegida pide elegirla; porcentaje sigue funcionando', async () => {
    const base = {
      tipoContrato: 'LOCACION',
      propiedadId,
      fechaFirma: hoy,
      partes: [
        { contactoId: c.duena, rolCodigo: 'propietario' },
        { contactoId: c.inquilino1, rolCodigo: 'inquilino' },
      ],
    };
    expect((await agente.post('/api/contratos').send(base)).status).toBe(400);
    const pct = await agente.post('/api/contratos').send({ ...base, comisionPorcentaje: 8 });
    expect(pct.status).toBe(201);
    expect(pct.body.comisionTipo).toBe('PORCENTAJE');
  });

  it('editar el contrato: cambiar un garante, sacar un inquilino y pasar a porcentaje', async () => {
    const res = await agente.patch(`/api/contratos/${contratoId}`).send({
      comisionTipo: 'PORCENTAJE',
      comisionPorcentaje: 7,
      partes: [
        { contactoId: c.duena, rolCodigo: 'propietario' },
        { contactoId: c.inquilino1, rolCodigo: 'inquilino' },
        { contactoId: c.garante2, rolCodigo: 'garante' },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      comisionTipo: 'PORCENTAJE',
      comisionPorcentaje: '7',
      comisionMonto: null,
    });
    const roles = res.body.partes
      .map(
        (p: { contactoId: string; rolEnContrato: { codigo: string } }) =>
          `${p.contactoId}:${p.rolEnContrato.codigo}`,
      )
      .sort();
    expect(roles).toEqual(
      [`${c.duena}:propietario`, `${c.inquilino1}:inquilino`, `${c.garante2}:garante`].sort(),
    );
  });

  it('se guarda incompleto y se completa después; con el alquiler activo no se puede volver atrás', async () => {
    const soloGarante = await agente.post('/api/contratos').send({
      tipoContrato: 'LOCACION',
      propiedadId,
      fechaFirma: '2025-03-01',
      fechaInicio: '2025-03-01',
      comisionTipo: 'NINGUNA',
      partes: [{ contactoId: c.garante1, rolCodigo: 'garante' }],
    });
    expect(soloGarante.status).toBe(201);
    const ruta = `/api/contratos/${soloGarante.body.id}`;
    const condicion = { monto: 100000, monedaCodigo: 'ARS', diaVencimiento: 10 };
    expect((await agente.post(`${ruta}/alquiler`).send(condicion)).status).toBe(400);

    const completo = await agente.patch(ruta).send({
      partes: [
        { contactoId: c.garante1, rolCodigo: 'garante' },
        { contactoId: c.inquilino1, rolCodigo: 'inquilino' },
        { contactoId: c.duena, rolCodigo: 'propietario' },
      ],
    });
    expect(completo.status).toBe(200);
    expect((await agente.post(`${ruta}/alquiler`).send(condicion)).status).toBe(201);
    const sacar = await agente.patch(ruta).send({ partes: [{ contactoId: c.garante1, rolCodigo: 'garante' }] });
    expect(sacar.status).toBe(400);
    expect((await admin.delete(`${ruta}/alquiler`)).status).toBeLessThan(300);
  });

  it('propietarios: un agente ya no los cambia; un administrador los edita de una vez', async () => {
    expect(
      (
        await agente
          .post('/api/titularidades')
          .send({ propiedadId, contactoId: c.otroDueno, porcentaje: 10 })
      ).status,
    ).toBe(403);
    const actuales = await admin.get('/api/titularidades').query({ propiedadId, vigentes: 'true' });
    const duena = actuales.body[0];
    expect(
      (await agente.put(`/api/titularidades/propiedad/${propiedadId}`).send({ titulares: [] }))
        .status,
    ).toBe(403);

    // Corregir la fecha desde (el caso Morel, arreglado a mano) y sumar un co-titular.
    const res = await admin.put(`/api/titularidades/propiedad/${propiedadId}`).send({
      titulares: [
        { id: duena.id, contactoId: c.duena, porcentaje: 60, vigenteDesde: '2020-01-01' },
        { contactoId: c.otroDueno, porcentaje: 40, vigenteDesde: '2020-01-01' },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.map((t: { porcentaje: string }) => Number(t.porcentaje)).sort()).toEqual([
      40, 60,
    ]);
    const pasaDe100 = await admin.put(`/api/titularidades/propiedad/${propiedadId}`).send({
      titulares: [
        { id: duena.id, contactoId: c.duena, porcentaje: 70, vigenteDesde: '2020-01-01' },
        { contactoId: c.garante1, porcentaje: 40, vigenteDesde: '2020-01-01' },
      ],
    });
    expect(pasaDe100.status).toBe(400);
  });

  describe('Depósito en cuotas, comisión de la operación y agenda de cobros en Tesorería', () => {
    let conDeposito: string;

    it('el contrato programa el depósito por persona y la comisión de cada parte, en cuotas', async () => {
      const res = await agente.post('/api/contratos').send({
        tipoContrato: 'LOCACION',
        propiedadId,
        fechaFirma: '2026-12-01',
        fechaInicio: '2026-12-01',
        comisionTipo: 'PORCENTAJE',
        comisionPorcentaje: 8,
        depositoCustodia: 'OTRO',
        depositoCustodiaNota: ' Escribanía ',
        honorarios: [
          { contactoId: c.inquilino1, porcentaje: 5, base: 6000000, monedaCodigo: 'ARS', cuotas: 2, primerVencimiento: '2026-12-01' },
          { contactoId: c.duena, importe: 150, monedaCodigo: 'USD', cuotas: 1, primerVencimiento: '2026-12-15', detalle: 'Firma' },
        ],
        partes: [
          { contactoId: c.duena, rolCodigo: 'propietario' },
          { contactoId: c.inquilino1, rolCodigo: 'inquilino' },
          { contactoId: c.garante1, rolCodigo: 'garante' },
        ],
        depositos: [
          { contactoId: c.inquilino1, importe: 600000, monedaCodigo: 'ARS', metodoPagoCodigo: 'transferencia', cuotas: 3, primerVencimiento: '2026-12-10' },
          { contactoId: c.garante1, importe: 100000, monedaCodigo: 'ARS', cuotas: 1, primerVencimiento: '2026-12-10' },
        ],
      });
      expect(res.status).toBe(201);
      conDeposito = res.body.id;
      expect(res.body).toMatchObject({
        comisionTipo: 'PORCENTAJE',
        depositoImporte: '700000',
        depositoCustodia: 'OTRO',
        depositoCustodiaNota: 'Escribanía',
      });
      expect(res.body.honorarios).toHaveLength(2);
      const cobros = res.body.cobrosProgramados as { concepto: { codigo: string }; cuota: number; importe: string; contacto: { id: string } }[];
      expect(cobros.filter((x) => x.concepto.codigo === 'deposito_garantia')).toHaveLength(4);
      const comision = cobros.filter((x) => x.concepto.codigo === 'comision');
      expect(comision.map((x) => [x.contacto.id, x.importe])).toEqual([
        [c.inquilino1, '150000'],
        [c.duena, '150'],
        [c.inquilino1, '150000'],
      ]);
    });

    it('un depósito o una comisión de alguien que no es parte del contrato se rechaza', async () => {
      const base = { tipoContrato: 'LOCACION', propiedadId, fechaFirma: hoy, partes: [{ contactoId: c.duena, rolCodigo: 'propietario' }, { contactoId: c.inquilino2, rolCodigo: 'inquilino' }] };
      const ajeno = await agente.post('/api/contratos').send({
        ...base,
        comisionTipo: 'NINGUNA',
        depositos: [{ contactoId: c.otroDueno, importe: 1, monedaCodigo: 'ARS', cuotas: 1, primerVencimiento: hoy }],
      });
      expect(ajeno.status).toBe(400);
      const honorario = { monedaCodigo: 'ARS', cuotas: 1, primerVencimiento: hoy };
      const conHonorario = (h: object) =>
        agente.post('/api/contratos').send({ ...base, comisionTipo: 'NINGUNA', honorarios: [{ ...honorario, ...h }] });
      expect((await conHonorario({ contactoId: c.otroDueno, importe: 1000 })).status).toBe(400);
      expect((await conHonorario({ contactoId: c.inquilino2, porcentaje: 5 })).status).toBe(400);
    });

    it('Tesorería: ve la agenda, registra el cobro de una cuota (una sola vez); un agente no entra', async () => {
      expect((await agente.get('/api/financiero/cobros-programados')).status).toBe(403);
      const agenda = await admin.get('/api/financiero/cobros-programados').query({ contratoId: conDeposito });
      expect(agenda.status).toBe(200);
      expect(agenda.body).toHaveLength(7);
      const primera = agenda.body.find((x: { concepto: { codigo: string }; cuota: number; contacto: { id: string } }) => x.concepto.codigo === 'deposito_garantia' && x.cuota === 1 && x.contacto.id === c.inquilino1);
      expect(primera.importe).toBe('200000');

      const caja = (await prisma.catalogoValor.findFirstOrThrow({ where: { codigo: 'caja', catalogoTipo: { codigo: 'tipo_cartera' } } })).id;
      const ars = (await prisma.catalogoValor.findFirstOrThrow({ where: { codigo: 'ARS', catalogoTipo: { codigo: 'moneda' } } })).id;
      carteraId = (await prisma.cartera.create({ data: { ambito: 'EMPRESARIAL', tipoId: caja, monedaId: ars, nombre: `${RUN} caja` } })).id;

      const cobrada = await admin.post(`/api/financiero/cobros-programados/${primera.id}/cobrar`).send({ carteraDestinoId: carteraId, fechaCobro: '2026-12-10' });
      expect(cobrada.status).toBe(201);
      expect(cobrada.body.estado).toBe('COBRADO');
      expect(cobrada.body.cobranza).toBeTruthy();
      expect((await admin.post(`/api/financiero/cobros-programados/${primera.id}/cobrar`).send({ carteraDestinoId: carteraId, fechaCobro: '2026-12-10' })).status).toBe(409);
    });

    it('comisión: lo que no cambia conserva sus cuotas; lo que cambia se reprograma; lo cobrado no se toca', async () => {
      type Hon = { id: string; contactoId: string; importe: string };
      type Cobro = { id: string; honorarioId: string | null; estado: string; cuota: number; concepto: { codigo: string } };
      const antes = (await agente.get(`/api/contratos/${conDeposito}`)).body;
      const delInquilino = (antes.honorarios as Hon[]).find((h) => h.contactoId === c.inquilino1)!;
      const deLaDuena = (antes.honorarios as Hon[]).find((h) => h.contactoId === c.duena)!;
      const inquilino = { id: delInquilino.id, contactoId: c.inquilino1, porcentaje: 5, base: 6000000, monedaCodigo: 'ARS', cuotas: 2, primerVencimiento: '2026-12-01' };
      const duena = { id: deLaDuena.id, contactoId: c.duena, importe: 200, monedaCodigo: 'USD', cuotas: 1, primerVencimiento: '2026-12-15' };

      const editado = await agente.patch(`/api/contratos/${conDeposito}`).send({ honorarios: [inquilino, duena] });
      expect(editado.status).toBe(200);
      const vivos = (editado.body.cobrosProgramados as Cobro[]).filter((x) => x.concepto.codigo === 'comision' && x.estado === 'PENDIENTE');
      expect(vivos).toHaveLength(3);
      expect(vivos.filter((x) => x.honorarioId === delInquilino.id)).toHaveLength(2);
      expect((editado.body.honorarios as Hon[]).map((h) => h.importe).sort()).toEqual(['200', '300000']);

      const primera = vivos.find((x) => x.honorarioId === delInquilino.id && x.cuota === 1)!;
      const cobrar = await admin
        .post(`/api/financiero/cobros-programados/${primera.id}/cobrar`)
        .send({ carteraDestinoId: carteraId, fechaCobro: '2026-12-10', metodoPagoCodigo: 'efectivo' });
      expect(cobrar.status).toBe(201);
      for (const honorarios of [[], [{ ...inquilino, cuotas: 3 }]]) {
        const res = await agente.patch(`/api/contratos/${conDeposito}`).send({ honorarios });
        expect(res.status).toBe(400);
        expect(res.body.message).toContain('cobradas');
      }
      // Dejarla igual y sacar la otra sí se puede, aunque esa persona salga del contrato.
      const igual = await agente.patch(`/api/contratos/${conDeposito}`).send({
        honorarios: [inquilino],
        partes: [
          { contactoId: c.duena, rolCodigo: 'propietario' },
          { contactoId: c.garante1, rolCodigo: 'garante' },
        ],
      });
      expect(igual.status).toBe(200);
      const volver = await agente.patch(`/api/contratos/${conDeposito}`).send({
        partes: [
          { contactoId: c.duena, rolCodigo: 'propietario' },
          { contactoId: c.inquilino1, rolCodigo: 'inquilino' },
          { contactoId: c.garante1, rolCodigo: 'garante' },
        ],
      });
      expect(volver.status).toBe(200);
      expect(igual.body.honorarios).toHaveLength(1);
    });

    it('editar el depósito anula lo pendiente y reprograma; lo cobrado queda', async () => {
      const res = await agente.patch(`/api/contratos/${conDeposito}`).send({
        depositos: [{ contactoId: c.inquilino1, importe: 400000, monedaCodigo: 'ARS', cuotas: 2, primerVencimiento: '2027-01-10' }],
      });
      expect(res.status).toBe(200);
      const deposito = (res.body.cobrosProgramados as { concepto: { codigo: string }; estado: string }[]).filter((x) => x.concepto.codigo === 'deposito_garantia');
      expect(deposito.filter((x) => x.estado === 'COBRADO')).toHaveLength(1);
      expect(deposito.filter((x) => x.estado === 'PENDIENTE')).toHaveLength(2);
      expect(deposito.filter((x) => x.estado === 'ANULADO')).toHaveLength(3);
    });
  });

  describe('Quién se queda con la comisión (2026-12-10)', () => {
    let conBeneficiarios: string;
    const base = () => ({
      tipoContrato: 'LOCACION',
      propiedadId,
      fechaFirma: hoy,
      comisionTipo: 'PORCENTAJE',
      comisionPorcentaje: 8,
      partes: [
        { contactoId: c.duena, rolCodigo: 'propietario' },
        { contactoId: c.inquilino2, rolCodigo: 'inquilino' },
      ],
    });

    it('varias personas con su parte; tienen que sumar 100', async () => {
      const mal = await agente
        .post('/api/contratos')
        .send({ ...base(), comisionBeneficiarios: [{ contactoId: c.otroDueno, porcentaje: 60 }, { contactoId: c.garante2, porcentaje: 30 }] });
      expect(mal.status).toBe(400);
      expect(mal.body.message).toContain('100');

      const res = await agente
        .post('/api/contratos')
        .send({ ...base(), comisionBeneficiarios: [{ contactoId: c.otroDueno, porcentaje: 60 }, { contactoId: c.garante2, porcentaje: 40 }] });
      expect(res.status).toBe(201);
      conBeneficiarios = res.body.id;
      const lista = res.body.comisionBeneficiarios as { contacto: { id: string }; porcentaje: string }[];
      expect(lista.map((b) => [b.contacto.id, b.porcentaje])).toEqual([
        [c.otroDueno, '60'],
        [c.garante2, '40'],
      ]);
    });

    it('editar reemplaza la lista; pasar a sin comisión la vacía', async () => {
      const una = await agente
        .patch(`/api/contratos/${conBeneficiarios}`)
        .send({ comisionBeneficiarios: [{ contactoId: c.garante2, porcentaje: 100 }] });
      expect(una.status).toBe(200);
      expect(una.body.comisionBeneficiarios).toHaveLength(1);
      const sin = await agente.patch(`/api/contratos/${conBeneficiarios}`).send({ comisionTipo: 'NINGUNA' });
      expect(sin.status).toBe(200);
      expect(sin.body.comisionBeneficiarios).toHaveLength(0);
    });
  });
});

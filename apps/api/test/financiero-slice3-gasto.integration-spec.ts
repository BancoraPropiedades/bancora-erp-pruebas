import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AmbitoCartera, PagadorGasto } from '@prisma/client';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { AppConfigModule } from '@infrastructure/config/app-config.module';
import { LoggingModule } from '@infrastructure/logging/logging.module';
import { PrismaModule } from '@infrastructure/persistence/prisma.module';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CarterasService } from '@domains/financiero/application/carteras.service';
import { GastosService } from '@domains/financiero/application/gastos.service';
import { MovimientosFinancierosService } from '@domains/financiero/application/movimientos-financieros.service';

/** Tests de integración contra Postgres real — docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md. */
describe('Financiero Slice 3 — Gasto (integración real)', () => {
  let prisma: PrismaService;
  let carteras: CarterasService;
  let gastos: GastosService;
  let actorId: string;
  let propiedadId: string;

  const carterasCreadasIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule, LoggingModule, PrismaModule, AuditModule],
      providers: [CatalogosService, CarterasService, MovimientosFinancierosService, GastosService],
    }).compile();

    prisma = moduleRef.get(PrismaService);
    await prisma.$connect();
    carteras = moduleRef.get(CarterasService);
    gastos = moduleRef.get(GastosService);

    const unUsuario = await prisma.usuario.findFirst();
    if (!unUsuario)
      throw new Error('El seed no corrió — no hay ningún Usuario para usar como actor.');
    actorId = unUsuario.id;

    const unaPropiedad = await prisma.propiedad.findFirst();
    if (!unaPropiedad)
      throw new Error('No hay ninguna Propiedad sembrada — este test necesita al menos una.');
    propiedadId = unaPropiedad.id;
  });

  afterAll(async () => {
    if (carterasCreadasIds.length > 0) {
      await prisma.gasto.deleteMany({
        where: { movimientos: { some: { carteraOrigenId: { in: carterasCreadasIds } } } },
      });
      await prisma.movimientoFinanciero.deleteMany({
        where: {
          OR: [
            { carteraOrigenId: { in: carterasCreadasIds } },
            { carteraDestinoId: { in: carterasCreadasIds } },
          ],
        },
      });
      await prisma.cartera.deleteMany({ where: { id: { in: carterasCreadasIds } } });
    }
    // Gastos sin Movimiento (pagador != BANCORA) no quedan atados a ninguna Cartera de test — se limpian por propiedadId + responsableId de este test run.
    await prisma.gasto.deleteMany({
      where: { propiedadId, responsableId: actorId, movimientos: { none: {} } },
    });
    await prisma.$disconnect();
  });

  async function nuevaCartera(nombre: string) {
    const cartera = await carteras.crear(
      { ambito: AmbitoCartera.EMPRESARIAL, tipoCodigo: 'caja', monedaCodigo: 'ARS', nombre },
      actorId,
    );
    carterasCreadasIds.push(cartera.id);
    return cartera;
  }

  it('caso A — pagador=BANCORA crea el Gasto y su Movimiento (EGRESO) real, el saldo de la Cartera baja', async () => {
    const cartera = await nuevaCartera('Test Slice3 — gasto pagado por Bancora');
    // saldo inicial
    const ingresoInicial = await prisma.movimientoFinanciero.create({
      data: {
        tipo: 'INGRESO',
        importe: 100000,
        monedaId: (
          await prisma.catalogoValor.findFirstOrThrow({
            where: { codigo: 'ARS', catalogoTipo: { codigo: 'moneda' } },
          })
        ).id,
        fecha: new Date('2026-09-08'),
        carteraDestinoId: cartera.id,
        responsableId: actorId,
        createdBy: actorId,
      },
    });
    expect(ingresoInicial.id).toBeDefined();

    const gasto = await gastos.crear(
      {
        propiedadId,
        fecha: '2026-09-08',
        importe: 30000,
        monedaCodigo: 'ARS',
        porcentajeResponsablePropietario: 100,
        pagador: PagadorGasto.BANCORA,
        carteraOrigenId: cartera.id,
      },
      actorId,
    );

    expect(gasto.movimientos).toHaveLength(1);
    expect(gasto.movimientos[0]!.tipo).toBe('EGRESO');
    expect(gasto.movimientos[0]!.gastoId).toBe(gasto.id);

    const saldo = await carteras.calcularSaldo(cartera.id);
    expect(saldo.toString()).toBe('70000');
  });

  it('caso C — pagador=INQUILINO responsable=inquilino no crea ningún Movimiento, el Gasto sigue siendo válido', async () => {
    const gasto = await gastos.crear(
      {
        propiedadId,
        fecha: '2026-09-08',
        importe: 15000,
        monedaCodigo: 'ARS',
        porcentajeResponsablePropietario: 0,
        pagador: PagadorGasto.INQUILINO,
      },
      actorId,
    );

    expect(gasto.movimientos).toHaveLength(0);
    expect(gasto.porcentajeResponsablePropietario.toString()).toBe('0');
  });

  it('rechaza pagador=BANCORA sin carteraOrigenId', async () => {
    await expect(
      gastos.crear(
        {
          propiedadId,
          fecha: '2026-09-08',
          importe: 100,
          monedaCodigo: 'ARS',
          porcentajeResponsablePropietario: 100,
          pagador: PagadorGasto.BANCORA,
        },
        actorId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza carteraOrigenId cuando pagador no es BANCORA', async () => {
    const cartera = await nuevaCartera('Test Slice3 — cartera indebida');
    await expect(
      gastos.crear(
        {
          propiedadId,
          fecha: '2026-09-08',
          importe: 100,
          monedaCodigo: 'ARS',
          porcentajeResponsablePropietario: 0,
          pagador: PagadorGasto.PROPIETARIO,
          carteraOrigenId: cartera.id,
        },
        actorId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('corregir preserva el Gasto original intacto y crea uno nuevo vinculado por ajustaGastoId', async () => {
    const cartera = await nuevaCartera('Test Slice3 — corrección de gasto');
    const monedaArsId = (
      await prisma.catalogoValor.findFirstOrThrow({
        where: { codigo: 'ARS', catalogoTipo: { codigo: 'moneda' } },
      })
    ).id;
    await prisma.movimientoFinanciero.create({
      data: {
        tipo: 'INGRESO',
        importe: 10000,
        monedaId: monedaArsId,
        fecha: new Date('2026-09-08'),
        carteraDestinoId: cartera.id,
        responsableId: actorId,
        createdBy: actorId,
      },
    });

    const original = await gastos.crear(
      {
        propiedadId,
        fecha: '2026-09-08',
        importe: 5000,
        monedaCodigo: 'ARS',
        porcentajeResponsablePropietario: 100,
        pagador: PagadorGasto.BANCORA,
        carteraOrigenId: cartera.id,
      },
      actorId,
    );

    const correctivo = await gastos.corregir(
      original.id,
      {
        fecha: '2026-09-08',
        importe: 500,
        monedaCodigo: 'ARS',
        porcentajeResponsablePropietario: 100,
        pagador: PagadorGasto.BANCORA,
        carteraOrigenId: cartera.id,
        motivo: 'Faltaba un adicional',
      },
      actorId,
    );

    expect(correctivo.ajustaGastoId).toBe(original.id);

    const releido = await gastos.obtener(original.id);
    expect(releido.importe.toString()).toBe('5000');
    expect(releido.correcciones).toHaveLength(1);
    expect(correctivo.propiedadId).toBe(propiedadId);
  });
});

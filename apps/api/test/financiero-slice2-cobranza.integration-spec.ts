import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AmbitoCartera } from '@prisma/client';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { AppConfigModule } from '@infrastructure/config/app-config.module';
import { LoggingModule } from '@infrastructure/logging/logging.module';
import { PrismaModule } from '@infrastructure/persistence/prisma.module';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CarterasService } from '@domains/financiero/application/carteras.service';
import { CobranzasService } from '@domains/financiero/application/cobranzas.service';
import { MovimientosFinancierosService } from '@domains/financiero/application/movimientos-financieros.service';

/**
 * Tests de integración contra Postgres real — docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md.
 * Requiere que exista al menos un Alquiler ya sembrado (el vertical slice
 * de Contrato/Alquiler ya lo garantiza vía `prisma/seed.ts` + el flujo
 * manual de una sesión anterior) — si no existe ninguno, el test lo dice
 * explícitamente en vez de fallar de forma confusa.
 */
describe('Financiero Slice 2 — Cobranza (integración real)', () => {
  let prisma: PrismaService;
  let carteras: CarterasService;
  let cobranzas: CobranzasService;
  let actorId: string;
  let alquilerId: string;
  let contratoFixtureId: string | undefined;

  const carterasCreadasIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule, LoggingModule, PrismaModule, AuditModule],
      providers: [
        CatalogosService,
        CarterasService,
        MovimientosFinancierosService,
        CobranzasService,
      ],
    }).compile();

    prisma = moduleRef.get(PrismaService);
    await prisma.$connect();
    carteras = moduleRef.get(CarterasService);
    cobranzas = moduleRef.get(CobranzasService);

    const unUsuario = await prisma.usuario.findFirst();
    if (!unUsuario)
      throw new Error('El seed no corrió — no hay ningún Usuario para usar como actor.');
    actorId = unUsuario.id;

    // Alquiler propio del test (Etapa 4, 2026-09-24): antes dependía de uno
    // cargado a mano en la base local, que no existe en una base recién
    // sembrada (CI). Se borra en afterAll.
    const unaPropiedad = await prisma.propiedad.findFirst();
    if (!unaPropiedad)
      throw new Error('No hay ninguna Propiedad sembrada — este test necesita al menos una.');
    const contrato = await prisma.contrato.create({
      data: {
        tipoContrato: 'LOCACION',
        propiedadId: unaPropiedad.id,
        fechaFirma: new Date('2026-08-01'),
        comisionPorcentaje: 5,
        createdBy: actorId,
      },
    });
    contratoFixtureId = contrato.id;
    const alquiler = await prisma.alquiler.create({
      data: { contratoId: contrato.id, createdBy: actorId },
    });
    alquilerId = alquiler.id;
  });

  afterAll(async () => {
    if (carterasCreadasIds.length > 0) {
      await prisma.cobranza.deleteMany({
        where: { movimientos: { some: { carteraDestinoId: { in: carterasCreadasIds } } } },
      });
      await prisma.movimientoFinanciero.deleteMany({
        where: { carteraDestinoId: { in: carterasCreadasIds } },
      });
      await prisma.cartera.deleteMany({ where: { id: { in: carterasCreadasIds } } });
    }
    if (contratoFixtureId) {
      await prisma.cobranza.deleteMany({ where: { alquilerId } });
      await prisma.alquiler.deleteMany({ where: { contratoId: contratoFixtureId } });
      await prisma.contrato.deleteMany({ where: { id: contratoFixtureId } });
    }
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

  it('crea la Cobranza y su Movimiento Financiero vinculado en la misma operación, y el saldo de la Cartera sube', async () => {
    const cartera = await nuevaCartera('Test Slice2 — cobranza básica');

    const cobranza = await cobranzas.crear(
      {
        alquilerId,
        carteraDestinoId: cartera.id,
        importe: 420000,
        monedaCodigo: 'ARS',
        fechaCobro: '2026-10-05',
        periodoDevengado: '2026-09-01',
        conceptoCodigo: 'canon',
        metodoPagoCodigo: 'transferencia',
      },
      actorId,
    );

    expect(cobranza.movimientos).toHaveLength(1);
    expect(cobranza.movimientos[0]!.cobranzaId).toBe(cobranza.id);
    expect(cobranza.movimientos[0]!.tipo).toBe('INGRESO');
    // periodoDevengado (septiembre) distinto de fechaCobro (octubre) — sección H.
    expect(cobranza.periodoDevengado.toISOString()).toBe('2026-09-01T00:00:00.000Z');
    expect(cobranza.fechaCobro.toISOString()).toBe('2026-10-05T00:00:00.000Z');

    const saldo = await carteras.calcularSaldo(cartera.id);
    expect(saldo.toString()).toBe('420000');
  });

  it('rechaza si no se indica exactamente uno de alquilerId/contratoId', async () => {
    const cartera = await nuevaCartera('Test Slice2 — XOR');

    await expect(
      cobranzas.crear(
        {
          carteraDestinoId: cartera.id,
          importe: 100,
          monedaCodigo: 'ARS',
          fechaCobro: '2026-09-07',
          periodoDevengado: '2026-09-01',
          conceptoCodigo: 'canon',
          metodoPagoCodigo: 'efectivo',
        },
        actorId,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      cobranzas.crear(
        {
          alquilerId,
          contratoId: '00000000-0000-0000-0000-000000000000',
          carteraDestinoId: cartera.id,
          importe: 100,
          monedaCodigo: 'ARS',
          fechaCobro: '2026-09-07',
          periodoDevengado: '2026-09-01',
          conceptoCodigo: 'canon',
          metodoPagoCodigo: 'efectivo',
        },
        actorId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('idempotencia: la misma clave no duplica la Cobranza ni su Movimiento', async () => {
    const cartera = await nuevaCartera('Test Slice2 — idempotencia');
    const key = `test-cobranza-idem-${Date.now()}`;
    const datos = {
      alquilerId,
      carteraDestinoId: cartera.id,
      importe: 50000,
      monedaCodigo: 'ARS',
      fechaCobro: '2026-09-07',
      periodoDevengado: '2026-09-01',
      conceptoCodigo: 'expensas',
      metodoPagoCodigo: 'efectivo',
    };

    const a = await cobranzas.crear(datos, actorId, key);
    const b = await cobranzas.crear(datos, actorId, key);
    expect(b.id).toBe(a.id);

    const saldo = await carteras.calcularSaldo(cartera.id);
    expect(saldo.toString()).toBe('50000');
  });

  it('corregir preserva la Cobranza original intacta y crea una nueva vinculada por ajustaCobranzaId', async () => {
    const cartera = await nuevaCartera('Test Slice2 — corrección');
    const original = await cobranzas.crear(
      {
        alquilerId,
        carteraDestinoId: cartera.id,
        importe: 300,
        monedaCodigo: 'ARS',
        fechaCobro: '2026-09-07',
        periodoDevengado: '2026-09-01',
        conceptoCodigo: 'canon',
        metodoPagoCodigo: 'efectivo',
      },
      actorId,
    );

    const correctiva = await cobranzas.corregir(
      original.id,
      {
        carteraDestinoId: cartera.id,
        importe: 50,
        monedaCodigo: 'ARS',
        fechaCobro: '2026-09-08',
        periodoDevengado: '2026-09-01',
        conceptoCodigo: 'canon',
        metodoPagoCodigo: 'efectivo',
        motivo: 'Faltaba un reintegro',
      },
      actorId,
    );

    expect(correctiva.ajustaCobranzaId).toBe(original.id);

    const releida = await cobranzas.obtener(original.id);
    expect(releida.importe.toString()).toBe('300');
    expect(releida.correcciones).toHaveLength(1);

    // Hereda el mismo Alquiler de la original — una corrección no cambia la operación inmobiliaria.
    expect(correctiva.alquilerId).toBe(alquilerId);
  });
});

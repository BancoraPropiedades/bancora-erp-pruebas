import { BadRequestException, UnprocessableEntityException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AmbitoCartera, TipoMovimientoFinanciero, TipoPersona } from '@prisma/client';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { AppConfigModule } from '@infrastructure/config/app-config.module';
import { LoggingModule } from '@infrastructure/logging/logging.module';
import { PrismaModule } from '@infrastructure/persistence/prisma.module';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { CarterasService } from '@domains/financiero/application/carteras.service';
import { MovimientosFinancierosService } from '@domains/financiero/application/movimientos-financieros.service';

/**
 * Tests de integración contra Postgres real (docker/docker-compose.yml
 * levantado) — docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección M.
 * Deliberadamente no mockean `PrismaService`: el mecanismo central de este
 * slice (`SELECT ... FOR UPDATE` + el trigger `fn_validar_saldo_no_negativo`)
 * no es observable con un mock — hay que ejecutarlo contra el motor real.
 *
 * `ACTOR` es un Usuario real ya sembrado por `prisma/seed.ts` — se resuelve
 * en `beforeAll`, no se hardcodea un UUID inventado.
 */
describe('Financiero Slice 1 — Cartera + Movimiento Financiero (integración real)', () => {
  let prisma: PrismaService;
  let carteras: CarterasService;
  let movimientos: MovimientosFinancierosService;
  let actorId: string;
  let contactoId: string;

  const carterasCreadasIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule, LoggingModule, PrismaModule, AuditModule],
      providers: [CatalogosService, CarterasService, MovimientosFinancierosService],
    }).compile();

    prisma = moduleRef.get(PrismaService);
    await prisma.$connect();
    carteras = moduleRef.get(CarterasService);
    movimientos = moduleRef.get(MovimientosFinancierosService);

    const unUsuario = await prisma.usuario.findFirst();
    if (!unUsuario)
      throw new Error(
        'El seed no corrió — no hay ningún Usuario para usar como actor de los tests.',
      );
    actorId = unUsuario.id;

    const tipoDocumentoId = await prisma.catalogoValor.findFirstOrThrow({
      where: { codigo: 'DNI', catalogoTipo: { codigo: CATALOGO_TIPOS.TIPO_DOCUMENTO } },
    });
    const contacto = await prisma.contacto.create({
      data: {
        tipoPersona: TipoPersona.FISICA,
        tipoDocumentoId: tipoDocumentoId.id,
        numeroDocumento: `TEST-FIN-${Date.now()}`,
        nombreCompleto: 'Contacto de test — Financiero Slice 1 (borrar sin culpa)',
      },
    });
    contactoId = contacto.id;
  });

  afterAll(async () => {
    if (carterasCreadasIds.length > 0) {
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
    await prisma.contacto.delete({ where: { id: contactoId } });
    await prisma.$disconnect();
  });

  async function nuevaCarteraEmpresarial(nombre: string) {
    const cartera = await carteras.crear(
      { ambito: AmbitoCartera.EMPRESARIAL, tipoCodigo: 'caja', monedaCodigo: 'ARS', nombre },
      actorId,
    );
    carterasCreadasIds.push(cartera.id);
    return cartera;
  }

  describe('Cartera', () => {
    it('se crea con saldo cero', async () => {
      const cartera = await nuevaCarteraEmpresarial('Test — saldo cero');
      expect(cartera.saldo.toString()).toBe('0');
    });

    it('PERSONAL sin contactoId se rechaza', async () => {
      await expect(
        carteras.crear(
          { ambito: AmbitoCartera.PERSONAL, tipoCodigo: 'caja', monedaCodigo: 'ARS', nombre: 'x' },
          actorId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('EMPRESARIAL con contactoId se rechaza', async () => {
      await expect(
        carteras.crear(
          {
            ambito: AmbitoCartera.EMPRESARIAL,
            contactoId,
            tipoCodigo: 'caja',
            monedaCodigo: 'ARS',
            nombre: 'x',
          },
          actorId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('Cartera inexistente al consultar lanza NotFound', async () => {
      await expect(carteras.obtener('00000000-0000-0000-0000-000000000000')).rejects.toThrow();
    });
  });

  describe('Ingreso', () => {
    it('sube el saldo de la Cartera de destino', async () => {
      const cartera = await nuevaCarteraEmpresarial('Test — ingreso');
      await movimientos.registrarIngreso(
        { carteraDestinoId: cartera.id, importe: 1000, monedaCodigo: 'ARS', fecha: '2026-09-07' },
        actorId,
      );
      const saldo = await carteras.calcularSaldo(cartera.id);
      expect(saldo.toString()).toBe('1000');
    });

    it('monto inválido (0) se rechaza', async () => {
      const cartera = await nuevaCarteraEmpresarial('Test — ingreso inválido');
      await expect(
        movimientos.registrarIngreso(
          { carteraDestinoId: cartera.id, importe: 0, monedaCodigo: 'ARS', fecha: '2026-09-07' },
          actorId,
        ),
      ).rejects.toThrow();
    });

    it('idempotencia: la misma clave no duplica el Movimiento ni infla el saldo', async () => {
      const cartera = await nuevaCarteraEmpresarial('Test — idempotencia ingreso');
      const key = `test-idem-${Date.now()}`;
      const a = await movimientos.registrarIngreso(
        { carteraDestinoId: cartera.id, importe: 500, monedaCodigo: 'ARS', fecha: '2026-09-07' },
        actorId,
        key,
      );
      const b = await movimientos.registrarIngreso(
        { carteraDestinoId: cartera.id, importe: 500, monedaCodigo: 'ARS', fecha: '2026-09-07' },
        actorId,
        key,
      );
      expect(b.id).toBe(a.id);
      const saldo = await carteras.calcularSaldo(cartera.id);
      expect(saldo.toString()).toBe('500');
    });
  });

  describe('Egreso', () => {
    it('saldo insuficiente se rechaza y el saldo queda intacto', async () => {
      const cartera = await nuevaCarteraEmpresarial('Test — egreso saldo insuficiente');
      await movimientos.registrarIngreso(
        { carteraDestinoId: cartera.id, importe: 100, monedaCodigo: 'ARS', fecha: '2026-09-07' },
        actorId,
      );

      await expect(
        movimientos.registrarEgreso(
          { carteraOrigenId: cartera.id, importe: 200, monedaCodigo: 'ARS', fecha: '2026-09-07' },
          actorId,
        ),
      ).rejects.toThrow(UnprocessableEntityException);

      const saldo = await carteras.calcularSaldo(cartera.id);
      expect(saldo.toString()).toBe('100');
    });

    it('concurrencia real: dos egresos simultáneos que juntos exceden el saldo — exactamente uno se rechaza, el saldo nunca queda negativo', async () => {
      const cartera = await nuevaCarteraEmpresarial('Test — concurrencia egresos');
      await movimientos.registrarIngreso(
        { carteraDestinoId: cartera.id, importe: 100000, monedaCodigo: 'ARS', fecha: '2026-09-07' },
        actorId,
      );

      const resultados = await Promise.allSettled([
        movimientos.registrarEgreso(
          { carteraOrigenId: cartera.id, importe: 80000, monedaCodigo: 'ARS', fecha: '2026-09-07' },
          actorId,
        ),
        movimientos.registrarEgreso(
          { carteraOrigenId: cartera.id, importe: 80000, monedaCodigo: 'ARS', fecha: '2026-09-07' },
          actorId,
        ),
      ]);

      const exitosos = resultados.filter((r) => r.status === 'fulfilled');
      const rechazados = resultados.filter((r) => r.status === 'rejected');
      expect(exitosos).toHaveLength(1);
      expect(rechazados).toHaveLength(1);

      const saldo = await carteras.calcularSaldo(cartera.id);
      expect(saldo.greaterThanOrEqualTo(0)).toBe(true);
      expect(saldo.toString()).toBe('20000');
    });
  });

  describe('Transferencia', () => {
    it('mueve el importe de origen a destino en una única operación atómica', async () => {
      const origen = await nuevaCarteraEmpresarial('Test — transferencia origen');
      const destino = await nuevaCarteraEmpresarial('Test — transferencia destino');
      await movimientos.registrarIngreso(
        { carteraDestinoId: origen.id, importe: 1000, monedaCodigo: 'ARS', fecha: '2026-09-07' },
        actorId,
      );

      await movimientos.registrarTransferencia(
        {
          carteraOrigenId: origen.id,
          carteraDestinoId: destino.id,
          importe: 400,
          monedaCodigo: 'ARS',
          fecha: '2026-09-07',
        },
        actorId,
      );

      expect((await carteras.calcularSaldo(origen.id)).toString()).toBe('600');
      expect((await carteras.calcularSaldo(destino.id)).toString()).toBe('400');
    });

    it('a la misma Cartera se rechaza', async () => {
      const cartera = await nuevaCarteraEmpresarial('Test — transferencia misma cartera');
      await expect(
        movimientos.registrarTransferencia(
          {
            carteraOrigenId: cartera.id,
            carteraDestinoId: cartera.id,
            importe: 100,
            monedaCodigo: 'ARS',
            fecha: '2026-09-07',
          },
          actorId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('con saldo insuficiente no deja ningún rastro (rollback completo)', async () => {
      const origen = await nuevaCarteraEmpresarial('Test — transferencia rollback origen');
      const destino = await nuevaCarteraEmpresarial('Test — transferencia rollback destino');
      await movimientos.registrarIngreso(
        { carteraDestinoId: origen.id, importe: 100, monedaCodigo: 'ARS', fecha: '2026-09-07' },
        actorId,
      );

      await expect(
        movimientos.registrarTransferencia(
          {
            carteraOrigenId: origen.id,
            carteraDestinoId: destino.id,
            importe: 999,
            monedaCodigo: 'ARS',
            fecha: '2026-09-07',
          },
          actorId,
        ),
      ).rejects.toThrow(UnprocessableEntityException);

      expect((await carteras.calcularSaldo(origen.id)).toString()).toBe('100');
      expect((await carteras.calcularSaldo(destino.id)).toString()).toBe('0');
    });
  });

  describe('Inmutabilidad y corrección', () => {
    it('corregir un Movimiento crea uno nuevo y deja el original exactamente intacto', async () => {
      const cartera = await nuevaCarteraEmpresarial('Test — corrección');
      await movimientos.registrarIngreso(
        { carteraDestinoId: cartera.id, importe: 1000, monedaCodigo: 'ARS', fecha: '2026-09-07' },
        actorId,
      );
      const original = await movimientos.registrarEgreso(
        {
          carteraOrigenId: cartera.id,
          importe: 300,
          monedaCodigo: 'ARS',
          fecha: '2026-09-07',
          concepto: 'Gasto mal cargado',
        },
        actorId,
      );

      const correctivo = await movimientos.corregir(
        original.id,
        {
          tipo: TipoMovimientoFinanciero.INGRESO,
          importe: 50,
          monedaCodigo: 'ARS',
          fecha: '2026-09-07',
          carteraDestinoId: cartera.id,
          motivo: 'Se cargó 50 de más',
        },
        actorId,
      );

      const releido = await movimientos.obtener(original.id);
      expect(releido.importe.toString()).toBe('300');
      expect(releido.concepto).toBe('Gasto mal cargado');
      expect(correctivo.ajustaMovimientoId).toBe(original.id);
    });
  });
});

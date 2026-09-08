import { Module } from '@nestjs/common';
import { PlataformaModule } from '@domains/plataforma/plataforma.module';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { CarterasService } from './application/carteras.service';
import { MovimientosFinancierosService } from './application/movimientos-financieros.service';
import { CarterasController } from './infrastructure/carteras.controller';
import { MovimientosFinancierosController } from './infrastructure/movimientos-financieros.controller';

/**
 * Dominio Financiero (docs/01_SYSTEM_ARCHITECTURE.md §5).
 *
 * Slice 1 (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md, sobre
 * docs/02_DATABASE_DESIGN.md v1.4 y docs/01_5_DOMAIN_MODEL.md v1.6):
 * Cartera + Movimiento Financiero — el motor básico de Tesorería sobre el
 * que se construirán Cobranza (Slice 2), Gasto (Slice 3), Obligación
 * Financiera (Slice 4) y Liquidación (Slice 5).
 *
 * Solo importa `PlataformaModule` (para `CatalogosService` — resolver
 * moneda/tipo_cartera/categoria_movimiento_financiero/centro_gasto) y
 * `AuditModule` (import explícito obligatorio, no es `@Global()` — el
 * mismo olvido ya se detectó y corrigió una vez para Comercial y
 * Operación Inmobiliaria). No importa `ComercialModule` ni
 * `OperacionInmobiliariaModule`: `PrismaService` es global
 * (`@Global()` en `PrismaModule`), así que las validaciones de existencia
 * de Contacto/Propiedad/Contrato/Alquiler se hacen consultando Prisma
 * directamente, mismo patrón que ya usa `TitularidadesService`/
 * `ContratosService` — no hace falta inyectar un service de otro dominio
 * solo para un `findUnique`.
 */
@Module({
  imports: [PlataformaModule, AuditModule],
  providers: [CarterasService, MovimientosFinancierosService],
  controllers: [CarterasController, MovimientosFinancierosController],
  exports: [CarterasService, MovimientosFinancierosService],
})
export class FinancieroModule {}

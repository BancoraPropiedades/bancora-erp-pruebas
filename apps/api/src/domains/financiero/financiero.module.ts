import { CobrosProgramadosService } from './application/cobros-programados.service';
import { CobrosProgramadosController } from './infrastructure/cobros-programados.controller';
import { RecibosService } from './application/recibos.service';
import { RecibosController } from './infrastructure/recibos.controller';
import { Module } from '@nestjs/common';
import { PlataformaModule } from '@domains/plataforma/plataforma.module';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { CarterasService } from './application/carteras.service';
import { CobranzasService } from './application/cobranzas.service';
import { GastosService } from './application/gastos.service';
import { LiquidacionesService } from './application/liquidaciones.service';
import { MovimientosFinancierosService } from './application/movimientos-financieros.service';
import { CarterasController } from './infrastructure/carteras.controller';
import { CobranzasController } from './infrastructure/cobranzas.controller';
import { GastosController } from './infrastructure/gastos.controller';
import { LiquidacionesController } from './infrastructure/liquidaciones.controller';
import { MovimientosFinancierosController } from './infrastructure/movimientos-financieros.controller';

/**
 * Dominio Financiero (docs/01_SYSTEM_ARCHITECTURE.md §5).
 *
 * Slice 1 (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md): Cartera +
 * Movimiento Financiero — el motor básico de Tesorería. Slice 2
 * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md): Cobranza, y Slice 3
 * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md): Gasto — ambos nacen
 * atados a un Movimiento Financiero real creado en la misma transacción
 * (`CobranzasService`/`GastosService` inyectan `MovimientosFinancierosService`
 * y reusan su `crearMovimientoEnTx`). Obligación Financiera (Slice 4) y
 * Liquidación (Slice 5) siguen sin implementar.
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
  providers: [CarterasService, MovimientosFinancierosService, CobranzasService, GastosService, LiquidacionesService, CobrosProgramadosService, RecibosService],
  controllers: [
    CarterasController,
    MovimientosFinancierosController,
    CobranzasController,
    GastosController,
    LiquidacionesController,
    CobrosProgramadosController,
    RecibosController,
  ],
  exports: [CarterasService, MovimientosFinancierosService, CobranzasService, GastosService],
})
export class FinancieroModule {}

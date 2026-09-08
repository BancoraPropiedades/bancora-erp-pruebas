import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import type { TipoMovimientoFinanciero } from '@prisma/client';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { MovimientosFinancierosService } from '../application/movimientos-financieros.service';
import { CorregirMovimientoDto } from './dto/corregir-movimiento.dto';
import { RegistrarAjusteDto } from './dto/registrar-ajuste.dto';
import { RegistrarEgresoDto } from './dto/registrar-egreso.dto';
import { RegistrarIngresoDto } from './dto/registrar-ingreso.dto';
import { RegistrarTransferenciaDto } from './dto/registrar-transferencia.dto';

/**
 * Público en esta etapa (mismo mecanismo temporal que el resto del CRM —
 * ver docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección A/S.1).
 *
 * Deliberadamente sin `PATCH`/`PUT`/`DELETE`: un Movimiento Financiero es
 * un hecho cerrado desde su creación (sección G de la spec) — la única
 * forma de "corregirlo" es `POST :id/corregir`, que crea un Movimiento
 * nuevo y nunca toca al original.
 */
@Controller('financiero/movimientos')
@Public()
export class MovimientosFinancierosController {
  constructor(private readonly movimientos: MovimientosFinancierosService) {}

  @Get()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  listar(
    @Query('carteraId') carteraId?: string,
    @Query('tipo') tipo?: TipoMovimientoFinanciero,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('categoriaId') categoriaId?: string,
  ) {
    return this.movimientos.listar({ carteraId, tipo, desde, hasta, categoriaId });
  }

  @Get(':id')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  obtener(@Param('id') id: string) {
    return this.movimientos.obtener(id);
  }

  @Post('ingresos')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  registrarIngreso(
    @Body() dto: RegistrarIngresoDto,
    @ActorId() actorId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.movimientos.registrarIngreso(dto, actorId, idempotencyKey);
  }

  @Post('egresos')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  registrarEgreso(
    @Body() dto: RegistrarEgresoDto,
    @ActorId() actorId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.movimientos.registrarEgreso(dto, actorId, idempotencyKey);
  }

  @Post('transferencias')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  registrarTransferencia(
    @Body() dto: RegistrarTransferenciaDto,
    @ActorId() actorId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.movimientos.registrarTransferencia(dto, actorId, idempotencyKey);
  }

  @Post('ajustes')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  registrarAjuste(
    @Body() dto: RegistrarAjusteDto,
    @ActorId() actorId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.movimientos.registrarAjuste(dto, actorId, idempotencyKey);
  }

  @Post(':id/corregir')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  corregir(
    @Param('id') id: string,
    @Body() dto: CorregirMovimientoDto,
    @ActorId() actorId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.movimientos.corregir(id, dto, actorId, idempotencyKey);
  }
}

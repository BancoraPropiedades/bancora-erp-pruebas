import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { GastosService } from '../application/gastos.service';
import { CorregirGastoDto } from './dto/corregir-gasto.dto';
import { CrearGastoDto } from './dto/crear-gasto.dto';

/**
 * Público en esta etapa (mismo mecanismo temporal que el resto del CRM —
 * docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección A/S.1). Sin
 * `PATCH`/`PUT`/`DELETE` — la única corrección es `POST :id/corregir`.
 */
@Controller('financiero/gastos')
@Public()
export class GastosController {
  constructor(private readonly gastos: GastosService) {}

  @Get()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  listar(
    @Query('propiedadId') propiedadId?: string,
    @Query('contratoId') contratoId?: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    return this.gastos.listar({ propiedadId, contratoId, desde, hasta });
  }

  @Get(':id')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  obtener(@Param('id') id: string) {
    return this.gastos.obtener(id);
  }

  @Post()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  crear(@Body() dto: CrearGastoDto, @ActorId() actorId: string, @Headers('idempotency-key') idempotencyKey?: string) {
    return this.gastos.crear(dto, actorId, idempotencyKey);
  }

  @Post(':id/corregir')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  corregir(
    @Param('id') id: string,
    @Body() dto: CorregirGastoDto,
    @ActorId() actorId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.gastos.corregir(id, dto, actorId, idempotencyKey);
  }
}

import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { LiquidacionesService } from '../application/liquidaciones.service';
import { ActualizarLiquidacionDto, GenerarLiquidacionesDto, ListarLiquidacionesQuery, PagarLiquidacionDto } from './dto/liquidacion.dto';

/**
 * Liquidaciones al propietario (2026-10-10). Mismos roles que el resto de
 * Tesorería: administrador y administración contable.
 */
@Controller('financiero/liquidaciones')
@Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
export class LiquidacionesController {
  constructor(private readonly liquidaciones: LiquidacionesService) {}

  @Get()
  listar(@Query() filtros: ListarLiquidacionesQuery) {
    return this.liquidaciones.listar(filtros);
  }

  @Post('generar')
  @HttpCode(HttpStatus.OK)
  generar(@Body() dto: GenerarLiquidacionesDto, @CurrentUserId() actorId: string) {
    return this.liquidaciones.generarMes(dto.anio, dto.mes, dto.propiedadId, actorId);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.liquidaciones.obtener(id);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarLiquidacionDto, @CurrentUserId() actorId: string) {
    return this.liquidaciones.actualizar(id, dto, actorId);
  }

  @Post(':id/recalcular')
  @HttpCode(HttpStatus.OK)
  recalcular(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.liquidaciones.recalcular(id, actorId);
  }

  @Post(':id/cerrar')
  @HttpCode(HttpStatus.OK)
  cerrar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.liquidaciones.cerrar(id, actorId);
  }

  @Post(':id/pagar')
  @HttpCode(HttpStatus.OK)
  pagar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PagarLiquidacionDto, @CurrentUserId() actorId: string) {
    return this.liquidaciones.pagar(id, dto, actorId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  eliminar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.liquidaciones.eliminar(id, actorId);
  }
}

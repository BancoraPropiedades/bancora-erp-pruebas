import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { EstadoRecibo } from '@prisma/client';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { RecibosService } from '../application/recibos.service';
import { AnularReciboDto, CobrarReciboDto, GuardarReciboDto } from './dto/recibo.dto';

/** Recibos de Tesorería (2026-12-14). */
@Controller('financiero/recibos')
@Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
export class RecibosController {
  constructor(private readonly recibos: RecibosService) {}

  @Get()
  listar(
    @Query('estado') estado?: string,
    @Query('propiedadId', new ParseUUIDPipe({ optional: true })) propiedadId?: string,
  ) {
    return this.recibos.listar({
      estado: estado && estado in EstadoRecibo ? (estado as EstadoRecibo) : undefined,
      propiedadId,
    });
  }

  /** Qué se le puede cobrar por una propiedad: alquiler del mes, expensas y cuotas pendientes. `mes`: YYYY-MM. */
  @Get('sugerencias')
  sugerencias(@Query('propiedadId', ParseUUIDPipe) propiedadId: string, @Query('mes') mes?: string) {
    return this.recibos.sugerencias(propiedadId, mes);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.recibos.obtener(id);
  }

  @Post()
  crear(@Body() dto: GuardarReciboDto, @CurrentUserId() actorId: string) {
    return this.recibos.crear(dto, actorId);
  }

  @Put(':id')
  editar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GuardarReciboDto, @CurrentUserId() actorId: string) {
    return this.recibos.editar(id, dto, actorId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  descartar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.recibos.descartar(id, actorId);
  }

  @Post(':id/emitir')
  emitir(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.recibos.emitir(id, actorId);
  }

  /** Registra la plata. Si todavía es un borrador, lo emite en el mismo paso. */
  @Post(':id/cobrar')
  cobrar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CobrarReciboDto, @CurrentUserId() actorId: string) {
    return this.recibos.cobrar(id, dto, actorId);
  }

  @Post(':id/anular')
  anular(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AnularReciboDto, @CurrentUserId() actorId: string) {
    return this.recibos.anular(id, dto.motivo, actorId);
  }
}

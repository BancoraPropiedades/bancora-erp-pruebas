import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { InteraccionesService } from '../application/interacciones.service';
import { ActualizarInteraccionDto, CrearInteraccionDto } from './dto/interaccion.dto';

/**
 * Interacciones con Contactos (2026-11-12): cualquier usuario del equipo las
 * lee y registra; cada uno edita solo las suyas (con historial). No se borran.
 */
@Controller('interacciones')
export class InteraccionesController {
  constructor(private readonly interacciones: InteraccionesService) {}

  @Get()
  listar(
    @Query('contactoId', new ParseUUIDPipe({ optional: true })) contactoId?: string,
    @Query('consultaId', new ParseUUIDPipe({ optional: true })) consultaId?: string,
    @Query('propiedadId', new ParseUUIDPipe({ optional: true })) propiedadId?: string,
  ) {
    return this.interacciones.listar({ contactoId, consultaId, propiedadId });
  }

  @Post()
  crear(@Body() dto: CrearInteraccionDto, @CurrentUserId() actorId: string) {
    return this.interacciones.crear(dto, actorId);
  }

  @Patch(':id')
  editar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarInteraccionDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.interacciones.editar(id, dto, actorId);
  }
}

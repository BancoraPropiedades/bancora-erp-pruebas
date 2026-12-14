import { Body, Controller, Delete, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { PropiedadServiciosService } from '../application/propiedad-servicios.service';
import { ActualizarPropiedadServicioDto, CrearPropiedadServicioDto } from './dto/propiedad-servicio.dto';

/** Servicios y cuentas de la Propiedad (2026-12-14): los carga cualquier usuario del equipo, como el resto de la ficha. */
@Controller('propiedades/:propiedadId/servicios')
export class PropiedadServiciosController {
  constructor(private readonly servicios: PropiedadServiciosService) {}

  @Post()
  crear(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Body() dto: CrearPropiedadServicioDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.servicios.crear(propiedadId, dto, actorId);
  }

  @Patch(':id')
  actualizar(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarPropiedadServicioDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.servicios.actualizar(propiedadId, id, dto, actorId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  eliminar(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUserId() actorId: string,
  ) {
    return this.servicios.eliminar(propiedadId, id, actorId);
  }
}

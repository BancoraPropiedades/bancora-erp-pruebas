import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { PropiedadesService } from '../application/propiedades.service';
import { ActualizarPropiedadDto } from './dto/actualizar-propiedad.dto';
import { CrearPropiedadDto } from './dto/crear-propiedad.dto';

/**
 * Requiere sesión real en todos los métodos — sin `@Roles(...)`: cualquier
 * Usuario del equipo carga y edita Propiedades (mismo criterio que el
 * resto de Operación Inmobiliaria; la matriz de permisos por rol es un
 * pendiente conocido de la auditoría del 2026-09-29).
 */
@Controller('propiedades')
export class PropiedadesController {
  constructor(private readonly propiedades: PropiedadesService) {}

  @Get()
  listar(@Query('q') q?: string) {
    return this.propiedades.listar(q);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.propiedades.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearPropiedadDto, @CurrentUserId() actorId: string) {
    return this.propiedades.crear(dto, actorId);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarPropiedadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.propiedades.actualizar(id, dto, actorId);
  }
}

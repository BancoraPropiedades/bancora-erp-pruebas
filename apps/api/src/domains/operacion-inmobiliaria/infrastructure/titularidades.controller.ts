import { Body, Controller, Get, Param, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { TitularidadesService } from '../application/titularidades.service';
import { CrearTitularidadDto } from './dto/crear-titularidad.dto';

/**
 * Requiere sesión real en todos los métodos, lecturas incluidas (2026-09-24:
 * antes las lecturas eran `@Public()` y exponían datos de clientes sin
 * login; las pantallas que leen desde el servidor ahora reenvían la
 * cookie de sesión) — sin `@Roles(...)` todavía: no hay una política de
 * negocio definida más allá de "estar autenticado".
 */
@Controller('titularidades')
export class TitularidadesController {
  constructor(private readonly titularidades: TitularidadesService) {}

  @Get()
  listarPorPropiedad(
    @Query('propiedadId') propiedadId: string,
    @Query('vigentes') vigentes?: string,
  ) {
    return this.titularidades.listarPorPropiedad(propiedadId, {
      soloVigentes: vigentes === 'true',
    });
  }

  @Post()
  crear(@Body() dto: CrearTitularidadDto, @CurrentUserId() actorId: string) {
    return this.titularidades.crear(dto, actorId);
  }

  @Post(':id/cerrar')
  cerrar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.titularidades.cerrar(id, actorId);
  }
}

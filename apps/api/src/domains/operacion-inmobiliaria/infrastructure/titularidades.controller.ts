import { Body, Controller, Get, Param, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { TitularidadesService } from '../application/titularidades.service';
import { CrearTitularidadDto } from './dto/crear-titularidad.dto';

/**
 * Requiere sesión real (feat/auth-mvp) salvo la lectura, marcada
 * `@Public()` explícitamente — sin `@Roles(...)` todavía: no hay una
 * política de negocio definida para este dominio más allá de "estar
 * autenticado" (ver matriz de endpoints del informe).
 */
@Controller('titularidades')
export class TitularidadesController {
  constructor(private readonly titularidades: TitularidadesService) {}

  @Get()
  @Public()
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

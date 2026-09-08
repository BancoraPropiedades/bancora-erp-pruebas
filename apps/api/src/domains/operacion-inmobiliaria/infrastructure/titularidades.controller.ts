import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { TitularidadesService } from '../application/titularidades.service';
import { CrearTitularidadDto } from './dto/crear-titularidad.dto';

/** Público en esta etapa (temporal, sin login real todavía). */
@Controller('titularidades')
@Public()
export class TitularidadesController {
  constructor(private readonly titularidades: TitularidadesService) {}

  @Get()
  listarPorPropiedad(@Query('propiedadId') propiedadId: string, @Query('vigentes') vigentes?: string) {
    return this.titularidades.listarPorPropiedad(propiedadId, { soloVigentes: vigentes === 'true' });
  }

  @Post()
  crear(@Body() dto: CrearTitularidadDto, @ActorId() actorId: string) {
    return this.titularidades.crear(dto, actorId);
  }

  @Post(':id/cerrar')
  cerrar(@Param('id') id: string, @ActorId() actorId: string) {
    return this.titularidades.cerrar(id, actorId);
  }
}

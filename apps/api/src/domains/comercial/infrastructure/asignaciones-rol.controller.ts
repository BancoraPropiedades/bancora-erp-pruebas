import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { AsignacionesRolService } from '../application/asignaciones-rol.service';
import { CrearAsignacionRolDto } from './dto/crear-asignacion-rol.dto';

/** Público en esta etapa (temporal, sin login real todavía). */
@Controller('asignaciones-rol')
@Public()
export class AsignacionesRolController {
  constructor(private readonly asignaciones: AsignacionesRolService) {}

  @Get()
  listar(@Query('contactoId') contactoId?: string, @Query('vigentes') vigentes?: string) {
    return this.asignaciones.listar({ contactoId, soloVigentes: vigentes === 'true' });
  }

  @Post()
  crear(@Body() dto: CrearAsignacionRolDto, @ActorId() actorId: string) {
    return this.asignaciones.crear(dto, actorId);
  }

  @Post(':id/cerrar')
  cerrar(@Param('id') id: string, @ActorId() actorId: string) {
    return this.asignaciones.cerrar(id, actorId);
  }
}

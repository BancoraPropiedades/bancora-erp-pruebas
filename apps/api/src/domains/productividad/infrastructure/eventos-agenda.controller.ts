import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { EstadoEventoAgenda } from '@prisma/client';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { EventosAgendaService } from '../application/eventos-agenda.service';
import { ActualizarEventoAgendaDto } from './dto/actualizar-evento-agenda.dto';
import { CambiarEstadoEventoAgendaDto } from './dto/cambiar-estado-evento-agenda.dto';
import { CrearEventoAgendaDto } from './dto/crear-evento-agenda.dto';
import { ReprogramarEventoAgendaDto } from './dto/reprogramar-evento-agenda.dto';

/** Misma política que `tareas.controller.ts`: requiere sesión real, sin `@Roles(...)` extra. */
@Controller('eventos-agenda')
export class EventosAgendaController {
  constructor(private readonly eventos: EventosAgendaService) {}

  @Post()
  crear(@Body() dto: CrearEventoAgendaDto, @CurrentUserId() actorId: string) {
    return this.eventos.crear(dto, actorId);
  }

  @Get()
  listar(
    @Query('agenteAsignadoId') agenteAsignadoId?: string,
    @Query('contactoId') contactoId?: string,
    @Query('propiedadId') propiedadId?: string,
    @Query('contratoId') contratoId?: string,
    @Query('estado') estado?: EstadoEventoAgenda,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    return this.eventos.listar({ agenteAsignadoId, contactoId, propiedadId, contratoId, estado, desde, hasta });
  }

  @Get(':id')
  obtener(@Param('id') id: string) {
    return this.eventos.obtener(id);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarEventoAgendaDto, @CurrentUserId() actorId: string) {
    return this.eventos.actualizar(id, dto, actorId);
  }

  @Patch(':id/estado')
  cambiarEstado(@Param('id') id: string, @Body() dto: CambiarEstadoEventoAgendaDto, @CurrentUserId() actorId: string) {
    return this.eventos.cambiarEstado(id, dto, actorId);
  }

  @Post(':id/reprogramar')
  reprogramar(@Param('id') id: string, @Body() dto: ReprogramarEventoAgendaDto, @CurrentUserId() actorId: string) {
    return this.eventos.reprogramar(id, dto, actorId);
  }
}

import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { EstadoEventoAgenda } from '@prisma/client';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { EventosAgendaService } from '../application/eventos-agenda.service';
import { GoogleCalendarImportService } from '../application/google-calendar-import.service';
import { ActualizarEventoAgendaDto } from './dto/actualizar-evento-agenda.dto';
import { CambiarEstadoEventoAgendaDto } from './dto/cambiar-estado-evento-agenda.dto';
import { CrearEventoAgendaDto } from './dto/crear-evento-agenda.dto';
import { ReprogramarEventoAgendaDto } from './dto/reprogramar-evento-agenda.dto';

/** Misma política que `tareas.controller.ts`: requiere sesión real, sin `@Roles(...)` extra. */
@Controller('eventos-agenda')
export class EventosAgendaController {
  constructor(
    private readonly eventos: EventosAgendaService,
    private readonly googleImport: GoogleCalendarImportService,
  ) {}

  @Post()
  crear(@Body() dto: CrearEventoAgendaDto, @CurrentUserId() actorId: string) {
    return this.eventos.crear(dto, actorId);
  }

  /** Trae ya los cambios del Google Calendar del usuario (la Agenda lo llama al abrirse) — además del polling cada 2 min. */
  @Post('sincronizar-google')
  sincronizarGoogle(@CurrentUserId() usuarioId: string) {
    return this.googleImport.sincronizarUsuario(usuarioId);
  }

  @Get()
  listar(
    @Query('agenteAsignadoId', new ParseUUIDPipe({ optional: true })) agenteAsignadoId?: string,
    @Query('contactoId', new ParseUUIDPipe({ optional: true })) contactoId?: string,
    @Query('propiedadId', new ParseUUIDPipe({ optional: true })) propiedadId?: string,
    @Query('contratoId', new ParseUUIDPipe({ optional: true })) contratoId?: string,
    @Query('estado', new ParseEnumPipe(EstadoEventoAgenda, { optional: true }))
    estado?: EstadoEventoAgenda,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    return this.eventos.listar({
      agenteAsignadoId,
      contactoId,
      propiedadId,
      contratoId,
      estado,
      desde,
      hasta,
    });
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.eventos.obtener(id);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarEventoAgendaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.eventos.actualizar(id, dto, actorId);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoEventoAgendaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.eventos.cambiarEstado(id, dto, actorId);
  }

  @Post(':id/reprogramar')
  reprogramar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReprogramarEventoAgendaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.eventos.reprogramar(id, dto, actorId);
  }
}

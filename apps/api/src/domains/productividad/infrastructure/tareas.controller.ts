import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { EstadoTarea } from '@prisma/client';
import { CurrentUser } from '@infrastructure/auth/current-user.decorator';
import type { AuthenticatedUser } from '@infrastructure/auth/types';
import { TareasService } from '../application/tareas.service';
import { ActualizarTareaDto } from './dto/actualizar-tarea.dto';
import { CambiarEstadoTareaDto } from './dto/cambiar-estado-tarea.dto';
import { CrearTareaDto } from './dto/crear-tarea.dto';
import { AsignarEtiquetasTareaDto } from './dto/etiqueta-tarea.dto';
import { ParseUuidListPipe } from './parse-uuid-list.pipe';

/**
 * Herramienta interna de equipo (2026-09-22). Permisos (reglas en
 * `domain/tarea-permisos.ts`): leer, cualquier usuario logueado; crear y
 * editar, el administrador cualquiera y cada usuario las suyas propias
 * (2026-11-12); cambiar estado, el administrador o el asignado.
 */
@Controller('tareas')
export class TareasController {
  constructor(private readonly tareas: TareasService) {}

  @Post()
  crear(@Body() dto: CrearTareaDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.tareas.crear(dto, { id: actor.sub, roles: actor.roles });
  }

  @Get()
  listar(
    @Query('asignadoAId', new ParseUUIDPipe({ optional: true })) asignadoAId?: string,
    @Query('estado', new ParseEnumPipe(EstadoTarea, { optional: true })) estado?: EstadoTarea,
    @Query('contactoId', new ParseUUIDPipe({ optional: true })) contactoId?: string,
    @Query('propiedadId', new ParseUUIDPipe({ optional: true })) propiedadId?: string,
    @Query('contratoId', new ParseUUIDPipe({ optional: true })) contratoId?: string,
    /** Lista separada por comas: Tareas con al menos una de esas etiquetas. */
    @Query('etiquetaIds', ParseUuidListPipe) etiquetaIds?: string[],
  ) {
    return this.tareas.listar({ asignadoAId, estado, contactoId, propiedadId, contratoId, etiquetaIds });
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.tareas.obtener(id);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarTareaDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.tareas.actualizar(id, dto, { id: actor.sub, roles: actor.roles });
  }

  /** Reemplaza las etiquetas: el administrador en cualquier Tarea, el resto en las suyas. */
  @Put(':id/etiquetas')
  asignarEtiquetas(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AsignarEtiquetasTareaDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.tareas.asignarEtiquetas(id, dto.etiquetaIds, { id: actor.sub, roles: actor.roles });
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoTareaDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.tareas.cambiarEstado(id, dto, { id: actor.sub, roles: actor.roles });
  }
}

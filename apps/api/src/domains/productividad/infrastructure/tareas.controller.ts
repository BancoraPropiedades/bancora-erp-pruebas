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
import { CurrentUser, CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import type { AuthenticatedUser } from '@infrastructure/auth/types';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { TareasService } from '../application/tareas.service';
import { ActualizarTareaDto } from './dto/actualizar-tarea.dto';
import { CambiarEstadoTareaDto } from './dto/cambiar-estado-tarea.dto';
import { CrearTareaDto } from './dto/crear-tarea.dto';
import { AsignarEtiquetasTareaDto } from './dto/etiqueta-tarea.dto';
import { ParseUuidListPipe } from './parse-uuid-list.pipe';

/**
 * Herramienta interna de equipo (2026-09-22). Permisos (2026-09-24, decisión
 * del usuario): leer, cualquier usuario logueado; crear y editar, solo
 * administrador (`@Roles`); cambiar estado, el administrador o el agente
 * asignado sin poder cancelar (regla en `domain/tarea-permisos.ts`).
 */
@Controller('tareas')
export class TareasController {
  constructor(private readonly tareas: TareasService) {}

  @Post()
  @Roles(AccessRole.ADMINISTRADOR)
  crear(@Body() dto: CrearTareaDto, @CurrentUserId() actorId: string) {
    return this.tareas.crear(dto, actorId);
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
  @Roles(AccessRole.ADMINISTRADOR)
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarTareaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.tareas.actualizar(id, dto, actorId);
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

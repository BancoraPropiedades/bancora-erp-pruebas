import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { EstadoTarea } from '@prisma/client';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { TareasService } from '../application/tareas.service';
import { ActualizarTareaDto } from './dto/actualizar-tarea.dto';
import { CambiarEstadoTareaDto } from './dto/cambiar-estado-tarea.dto';
import { CrearTareaDto } from './dto/crear-tarea.dto';

/**
 * Herramienta interna de equipo (2026-09-22) — requiere sesión real para
 * todos los métodos, sin `@Roles(...)` extra: cualquier usuario logueado
 * puede gestionar tareas propias o del equipo (no hay política de negocio
 * distinta todavía, mismo criterio "solo autenticación" que Comercial).
 */
@Controller('tareas')
export class TareasController {
  constructor(private readonly tareas: TareasService) {}

  @Post()
  crear(@Body() dto: CrearTareaDto, @CurrentUserId() actorId: string) {
    return this.tareas.crear(dto, actorId);
  }

  @Get()
  listar(
    @Query('asignadoAId') asignadoAId?: string,
    @Query('estado') estado?: EstadoTarea,
    @Query('contactoId') contactoId?: string,
    @Query('propiedadId') propiedadId?: string,
    @Query('contratoId') contratoId?: string,
  ) {
    return this.tareas.listar({ asignadoAId, estado, contactoId, propiedadId, contratoId });
  }

  @Get(':id')
  obtener(@Param('id') id: string) {
    return this.tareas.obtener(id);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarTareaDto, @CurrentUserId() actorId: string) {
    return this.tareas.actualizar(id, dto, actorId);
  }

  @Patch(':id/estado')
  cambiarEstado(@Param('id') id: string, @Body() dto: CambiarEstadoTareaDto, @CurrentUserId() actorId: string) {
    return this.tareas.cambiarEstado(id, dto, actorId);
  }
}

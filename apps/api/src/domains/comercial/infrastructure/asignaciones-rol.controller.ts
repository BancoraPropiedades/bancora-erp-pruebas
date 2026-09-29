import { Body, Controller, Get, Param, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AsignacionesRolService } from '../application/asignaciones-rol.service';
import { CrearAsignacionRolDto } from './dto/crear-asignacion-rol.dto';

/**
 * Requiere sesión real en todos los métodos, lecturas incluidas (2026-09-24:
 * antes las lecturas eran `@Public()` y exponían datos de clientes sin
 * login; las pantallas que leen desde el servidor ahora reenvían la
 * cookie de sesión) — sin `@Roles(...)` todavía: no hay una política de
 * negocio definida más allá de "estar autenticado".
 */
@Controller('asignaciones-rol')
export class AsignacionesRolController {
  constructor(private readonly asignaciones: AsignacionesRolService) {}

  @Get()
  listar(@Query('contactoId') contactoId?: string, @Query('vigentes') vigentes?: string) {
    return this.asignaciones.listar({ contactoId, soloVigentes: vigentes === 'true' });
  }

  @Post()
  crear(@Body() dto: CrearAsignacionRolDto, @CurrentUserId() actorId: string) {
    return this.asignaciones.crear(dto, actorId);
  }

  @Post(':id/cerrar')
  cerrar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.asignaciones.cerrar(id, actorId);
  }
}

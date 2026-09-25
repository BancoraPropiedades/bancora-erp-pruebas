import { Body, Controller, Get, Param, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { AsignacionesRolService } from '../application/asignaciones-rol.service';
import { CrearAsignacionRolDto } from './dto/crear-asignacion-rol.dto';

/**
 * Requiere sesión real (feat/auth-mvp) salvo la lectura, marcada
 * `@Public()` explícitamente método por método — sin `@Roles(...)`
 * todavía: no hay una política de negocio definida para este endpoint
 * más allá de "estar autenticado" (ver matriz de endpoints del informe).
 */
@Controller('asignaciones-rol')
export class AsignacionesRolController {
  constructor(private readonly asignaciones: AsignacionesRolService) {}

  @Get()
  @Public()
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

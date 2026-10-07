import { Body, Controller, Delete, Get, Param, ParseBoolPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { EtiquetasTareaService } from '../application/etiquetas-tarea.service';
import { ActualizarEtiquetaTareaDto, CrearEtiquetaTareaDto } from './dto/etiqueta-tarea.dto';

/**
 * Catálogo de Etiquetas de Tarea (2026-10-07). Leer: cualquier usuario
 * logueado (las usa para etiquetar y filtrar). Gestionar: solo administrador.
 * `DELETE` archiva, no borra.
 */
@Controller('etiquetas-tarea')
export class EtiquetasTareaController {
  constructor(private readonly etiquetas: EtiquetasTareaService) {}

  @Get()
  listar(@Query('incluirArchivadas', new ParseBoolPipe({ optional: true })) incluirArchivadas?: boolean) {
    return this.etiquetas.listar(incluirArchivadas ?? false);
  }

  @Post()
  @Roles(AccessRole.ADMINISTRADOR)
  crear(@Body() dto: CrearEtiquetaTareaDto, @CurrentUserId() actorId: string) {
    return this.etiquetas.crear(dto, actorId);
  }

  @Patch(':id')
  @Roles(AccessRole.ADMINISTRADOR)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarEtiquetaTareaDto, @CurrentUserId() actorId: string) {
    return this.etiquetas.actualizar(id, dto, actorId);
  }

  @Delete(':id')
  @Roles(AccessRole.ADMINISTRADOR)
  archivar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.etiquetas.archivar(id, actorId);
  }
}

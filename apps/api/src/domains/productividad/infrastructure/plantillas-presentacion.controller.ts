import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { PlantillasPresentacionService } from '../application/plantillas-presentacion.service';
import { CrearPlantillaPresentacionDto } from './dto/crear-plantilla-presentacion.dto';

/** Solo ADMINISTRADOR gestiona plantillas (identidad visual de marca) — cualquier AGENTE puede generar Presentaciones a partir de ellas (`PresentacionesController`). */
@Controller('productividad/presentaciones/plantillas')
export class PlantillasPresentacionController {
  constructor(private readonly plantillas: PlantillasPresentacionService) {}

  @Get()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.AGENTE)
  listar() {
    return this.plantillas.listar();
  }

  @Get(':id')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.AGENTE)
  obtener(@Param('id') id: string) {
    return this.plantillas.obtener(id);
  }

  @Post()
  @Roles(AccessRole.ADMINISTRADOR)
  crear(@Body() dto: CrearPlantillaPresentacionDto, @CurrentUserId() actorId: string) {
    return this.plantillas.crear(dto, actorId);
  }

  @Post(':id/desactivar')
  @Roles(AccessRole.ADMINISTRADOR)
  desactivar(@Param('id') id: string, @CurrentUserId() actorId: string) {
    return this.plantillas.desactivar(id, actorId);
  }
}

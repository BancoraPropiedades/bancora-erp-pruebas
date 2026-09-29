import { Controller, Get, Param, Post, Body } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { PresentacionesService } from '../application/presentaciones.service';
import { GenerarPresentacionDto } from './dto/generar-presentacion.dto';

@Controller('productividad/presentaciones')
export class PresentacionesController {
  constructor(private readonly presentaciones: PresentacionesService) {}

  @Get()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.AGENTE)
  listar() {
    return this.presentaciones.listar();
  }

  @Get(':id')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.AGENTE)
  obtener(@Param('id') id: string) {
    return this.presentaciones.obtener(id);
  }

  /** Llamada síncrona: la IA redacta el contenido y el .pptx se renderiza y sube antes de responder — sin cola, el volumen esperado hoy no la justifica. */
  @Post('generar')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.AGENTE)
  generar(@Body() dto: GenerarPresentacionDto, @CurrentUserId() actorId: string) {
    return this.presentaciones.generar(dto, actorId);
  }

  /** URL firmada de descarga directa (S3/MinIO) — el archivo nunca pasa por el proceso de Node. */
  @Get(':id/descargar')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.AGENTE)
  async descargar(@Param('id') id: string) {
    const url = await this.presentaciones.obtenerUrlDescarga(id);
    return { url };
  }
}

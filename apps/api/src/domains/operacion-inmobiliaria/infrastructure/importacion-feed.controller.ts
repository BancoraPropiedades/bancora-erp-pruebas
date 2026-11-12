import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { ImportacionFeedService } from '../application/importacion-feed.service';

/**
 * Importación de las propiedades del feed web (2026-10-01). Solo
 * administradores: crea propiedades, ofertas y fotos en bloque.
 */
@Controller('importaciones/feed-propiedades')
@Roles(AccessRole.ADMINISTRADOR)
export class ImportacionFeedController {
  constructor(private readonly importacion: ImportacionFeedService) {}

  @Get()
  estado() {
    return this.importacion.obtenerEstado();
  }

  /** Arranca en segundo plano y responde enseguida con el estado inicial (202). */
  /** Compara la web con Bancora sin modificar nada (2026-11-12). */
  @Get('diagnostico')
  diagnostico() {
    return this.importacion.diagnosticar();
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  iniciar(@CurrentUserId() actorId: string) {
    return this.importacion.iniciar(actorId);
  }
}

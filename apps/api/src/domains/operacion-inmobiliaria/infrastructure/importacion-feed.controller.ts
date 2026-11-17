import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { DiferenciasWebService } from '../application/diferencias-web.service';
import { ImportacionFeedService } from '../application/importacion-feed.service';
import { AplicarDiferenciaWebDto } from './dto/aplicar-diferencia-web.dto';

/**
 * Importación de las propiedades del feed web (2026-10-01). Solo
 * administradores: crea propiedades, ofertas y fotos en bloque.
 */
@Controller('importaciones/feed-propiedades')
@Roles(AccessRole.ADMINISTRADOR)
export class ImportacionFeedController {
  constructor(
    private readonly importacion: ImportacionFeedService,
    private readonly diferencias: DiferenciasWebService,
  ) {}

  @Get()
  estado() {
    return this.importacion.obtenerEstado();
  }

  /** Compara la web con Bancora sin modificar nada (2026-11-12); desde 2026-11-17 la revisión queda guardada. */
  @Get('diagnostico')
  diagnostico() {
    return this.diferencias.revisar(false);
  }

  /** La última revisión guardada (manual o nocturna), sin volver a leer la web. `null` si nunca se revisó. */
  @Get('diagnostico/ultima')
  async ultimaRevision() {
    return (await this.diferencias.ultima()) ?? { id: null };
  }

  /** Aplica o ignora una diferencia con la web (2026-11-17, punto 6.2 del plan). */
  @Post('diferencias/aplicar')
  @HttpCode(HttpStatus.OK)
  aplicarDiferencia(@Body() dto: AplicarDiferenciaWebDto, @CurrentUserId() actorId: string) {
    return this.diferencias.aplicar(dto, actorId);
  }

  /** Arranca en segundo plano y responde enseguida con el estado inicial (202). */

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  iniciar(@CurrentUserId() actorId: string) {
    return this.importacion.iniciar(actorId);
  }
}

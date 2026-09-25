import { Controller, Get, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { Public } from '@infrastructure/auth/public.decorator';
import { PropiedadesService } from '../application/propiedades.service';

/**
 * Requiere sesión real (feat/auth-mvp) salvo las lecturas, marcadas
 * `@Public()` explícitamente método por método — mismo patrón que
 * `OfertasController`. Sin `@Roles(...)` todavía: solo hay lecturas, sin
 * alta/edición (ver comentario de `PropiedadesService`).
 */
@Controller('propiedades')
export class PropiedadesController {
  constructor(private readonly propiedades: PropiedadesService) {}

  @Get()
  @Public()
  listar(@Query('q') q?: string) {
    return this.propiedades.listar(q);
  }

  @Get(':id')
  @Public()
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.propiedades.obtener(id);
  }
}

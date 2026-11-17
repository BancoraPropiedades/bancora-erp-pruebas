import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { BusquedaService } from '../application/busqueda.service';

/** Buscador general del encabezado (2026-11-17): requiere sesión; las notas personales son solo las propias. */
@Controller('busqueda')
export class BusquedaController {
  constructor(private readonly busqueda: BusquedaService) {}

  @Get()
  buscar(@Query('q') q: string | undefined, @CurrentUserId() usuarioId: string) {
    return this.busqueda.buscar(q ?? '', usuarioId);
  }
}

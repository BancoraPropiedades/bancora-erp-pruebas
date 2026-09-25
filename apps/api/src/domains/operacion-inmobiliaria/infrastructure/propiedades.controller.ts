import { Controller, Get, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { PropiedadesService } from '../application/propiedades.service';

/**
 * Requiere sesión real en todos los métodos, lecturas incluidas (2026-09-24:
 * antes las lecturas eran `@Public()` y exponían datos de clientes sin
 * login; las pantallas que leen desde el servidor ahora reenvían la
 * cookie de sesión) — sin `@Roles(...)` todavía: no hay una política de
 * negocio definida más allá de "estar autenticado".
 */
@Controller('propiedades')
export class PropiedadesController {
  constructor(private readonly propiedades: PropiedadesService) {}

  @Get()
  listar(@Query('q') q?: string) {
    return this.propiedades.listar(q);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.propiedades.obtener(id);
  }
}

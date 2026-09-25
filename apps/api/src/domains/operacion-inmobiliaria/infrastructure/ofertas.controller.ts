import { Body, Controller, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { OfertasService } from '../application/ofertas.service';
import { ActualizarOfertaDto } from './dto/actualizar-oferta.dto';
import { CrearOfertaDto } from './dto/crear-oferta.dto';

/**
 * Requiere sesión real en todos los métodos, lecturas incluidas (2026-09-24:
 * antes las lecturas eran `@Public()` y exponían datos de clientes sin
 * login; las pantallas que leen desde el servidor ahora reenvían la
 * cookie de sesión) — sin `@Roles(...)` todavía: no hay una política de
 * negocio definida más allá de "estar autenticado".
 */
@Controller('ofertas')
export class OfertasController {
  constructor(private readonly ofertas: OfertasService) {}

  @Post()
  crear(@Body() dto: CrearOfertaDto, @CurrentUserId() actorId: string) {
    return this.ofertas.crear(dto, actorId);
  }

  @Get()
  listar(
    @Query('propiedadId') propiedadId?: string,
    @Query('operacionCodigo') operacionCodigo?: string,
    @Query('soloVigentes') soloVigentes?: string,
  ) {
    return this.ofertas.listar({
      propiedadId,
      operacionCodigo,
      soloVigentes: soloVigentes === 'true',
    });
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.ofertas.obtener(id);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarOfertaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.ofertas.actualizar(id, dto, actorId);
  }

  @Patch(':id/finalizar')
  finalizarVigencia(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.ofertas.finalizarVigencia(id, actorId);
  }
}

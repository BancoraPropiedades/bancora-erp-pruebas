import { Body, Controller, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { OfertasService } from '../application/ofertas.service';
import { ActualizarOfertaDto } from './dto/actualizar-oferta.dto';
import { CrearOfertaDto } from './dto/crear-oferta.dto';

/**
 * Requiere sesión real (feat/auth-mvp) salvo las lecturas, marcadas
 * `@Public()` explícitamente método por método — sin `@Roles(...)`
 * todavía: no hay una política de negocio definida para este dominio más
 * allá de "estar autenticado" (ver matriz de endpoints del informe).
 */
@Controller('ofertas')
export class OfertasController {
  constructor(private readonly ofertas: OfertasService) {}

  @Post()
  crear(@Body() dto: CrearOfertaDto, @CurrentUserId() actorId: string) {
    return this.ofertas.crear(dto, actorId);
  }

  @Get()
  @Public()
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
  @Public()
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

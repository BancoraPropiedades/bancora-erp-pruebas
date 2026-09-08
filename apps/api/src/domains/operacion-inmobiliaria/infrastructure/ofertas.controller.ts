import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { OfertasService } from '../application/ofertas.service';
import { ActualizarOfertaDto } from './dto/actualizar-oferta.dto';
import { CrearOfertaDto } from './dto/crear-oferta.dto';

/** Público en esta etapa (temporal, sin login real todavía). */
@Controller('ofertas')
@Public()
export class OfertasController {
  constructor(private readonly ofertas: OfertasService) {}

  @Post()
  crear(@Body() dto: CrearOfertaDto, @ActorId() actorId: string) {
    return this.ofertas.crear(dto, actorId);
  }

  @Get()
  listar(
    @Query('propiedadId') propiedadId?: string,
    @Query('operacionCodigo') operacionCodigo?: string,
    @Query('soloVigentes') soloVigentes?: string,
  ) {
    return this.ofertas.listar({ propiedadId, operacionCodigo, soloVigentes: soloVigentes === 'true' });
  }

  @Get(':id')
  obtener(@Param('id') id: string) {
    return this.ofertas.obtener(id);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarOfertaDto, @ActorId() actorId: string) {
    return this.ofertas.actualizar(id, dto, actorId);
  }

  @Patch(':id/finalizar')
  finalizarVigencia(@Param('id') id: string, @ActorId() actorId: string) {
    return this.ofertas.finalizarVigencia(id, actorId);
  }
}

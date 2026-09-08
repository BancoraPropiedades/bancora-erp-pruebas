import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '@infrastructure/auth/public.decorator';
import { CatalogosService } from '../application/catalogos.service';

/**
 * Público en esta etapa (temporal): no existe todavía login real
 * (dominio Plataforma completo) — ver comercial/infrastructure para la
 * misma nota. Son datos de referencia, no sensibles.
 */
@Controller('catalogos')
@Public()
export class CatalogosController {
  constructor(private readonly catalogos: CatalogosService) {}

  @Get(':tipo')
  listar(@Param('tipo') tipo: string) {
    return this.catalogos.listarPorTipo(tipo);
  }
}

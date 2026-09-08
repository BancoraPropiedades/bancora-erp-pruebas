import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '@infrastructure/auth/public.decorator';
import { PropiedadesService } from '../application/propiedades.service';

/** Público en esta etapa (temporal, sin login real todavía). */
@Controller('propiedades')
@Public()
export class PropiedadesController {
  constructor(private readonly propiedades: PropiedadesService) {}

  @Get()
  listar(@Query('q') q?: string) {
    return this.propiedades.listar(q);
  }

  @Get(':id')
  obtener(@Param('id') id: string) {
    return this.propiedades.obtener(id);
  }
}

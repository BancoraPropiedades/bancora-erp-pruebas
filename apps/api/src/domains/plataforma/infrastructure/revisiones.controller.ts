import { Controller, Get, ParseEnumPipe, ParseUUIDPipe, Query } from '@nestjs/common';
import { TipoEntidadRevisada } from '@prisma/client';
import { RevisionesService } from '../application/revisiones.service';

/**
 * Versiones anteriores de un texto editado (2026-11-12). Las ve cualquier
 * usuario del equipo que pueda ver el texto actual — el punto es que el
 * historial sea transparente.
 */
@Controller('revisiones')
export class RevisionesController {
  constructor(private readonly revisiones: RevisionesService) {}

  @Get()
  listar(
    @Query('entidadTipo', new ParseEnumPipe(TipoEntidadRevisada)) entidadTipo: TipoEntidadRevisada,
    @Query('entidadId', ParseUUIDPipe) entidadId: string,
  ) {
    return this.revisiones.listar(entidadTipo, entidadId);
  }
}

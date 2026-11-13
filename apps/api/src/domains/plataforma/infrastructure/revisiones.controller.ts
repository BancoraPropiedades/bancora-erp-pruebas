import { Controller, ForbiddenException, Get, ParseEnumPipe, ParseUUIDPipe, Query } from '@nestjs/common';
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
    // Las notas personales son privadas: su historial se pide en /notas-personales/:id/versiones (solo el autor).
    if (entidadTipo === TipoEntidadRevisada.NOTA_PERSONAL) {
      throw new ForbiddenException('El historial de una nota personal lo ve solo su autor.');
    }
    return this.revisiones.listar(entidadTipo, entidadId);
  }
}

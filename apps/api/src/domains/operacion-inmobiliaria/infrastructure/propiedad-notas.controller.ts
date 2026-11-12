import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { PropiedadNotasService } from '../application/propiedad-notas.service';
import { CrearNotaPropiedadDto } from './dto/crear-nota-propiedad.dto';

/** Bitácora de la Propiedad (2026-10-10): cualquier usuario del equipo la lee y agrega notas; cada uno corrige las suyas, con historial (2026-11-12). Sin borrado. */
@Controller('propiedades/:propiedadId/notas')
export class PropiedadNotasController {
  constructor(private readonly notas: PropiedadNotasService) {}

  @Get()
  listar(@Param('propiedadId', ParseUUIDPipe) propiedadId: string) {
    return this.notas.listar(propiedadId);
  }

  @Post()
  crear(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Body() dto: CrearNotaPropiedadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.notas.crear(propiedadId, dto.texto, actorId);
  }

  @Patch(':notaId')
  editar(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Param('notaId', ParseUUIDPipe) notaId: string,
    @Body() dto: CrearNotaPropiedadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.notas.editar(propiedadId, notaId, dto.texto, actorId);
  }
}

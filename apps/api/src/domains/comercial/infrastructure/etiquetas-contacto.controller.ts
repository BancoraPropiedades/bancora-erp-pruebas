import { Body, Controller, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AsignacionesRolService } from '../application/asignaciones-rol.service';

export class CrearEtiquetaDto {
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  nombre!: string;
}

export class EtiquetasDeContactoDto {
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  codigos!: string[];
}

/**
 * Etiquetas de los contactos (2026-11-24): roles y etiquetas son lo mismo.
 * La lista se lee de `GET /catalogos/rol_contacto`.
 */
@Controller('etiquetas-contacto')
export class EtiquetasContactoController {
  constructor(private readonly asignaciones: AsignacionesRolService) {}

  /** Etiqueta nueva (cualquier usuario). Si ya existe, devuelve esa. */
  @Post()
  crear(@Body() dto: CrearEtiquetaDto, @CurrentUserId() actorId: string) {
    return this.asignaciones.crearEtiqueta(dto.nombre, actorId);
  }

  /** Deja al contacto con exactamente estas etiquetas. */
  @Put(':contactoId')
  sincronizar(
    @Param('contactoId', ParseUUIDPipe) contactoId: string,
    @Body() dto: EtiquetasDeContactoDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.asignaciones.sincronizar(contactoId, dto.codigos, actorId);
  }
}

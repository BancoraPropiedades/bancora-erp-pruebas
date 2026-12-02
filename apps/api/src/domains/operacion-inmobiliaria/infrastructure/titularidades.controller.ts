import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { CurrentUser, CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import type { AuthenticatedUser } from '@infrastructure/auth/types';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { TitularidadesService } from '../application/titularidades.service';
import { CrearTitularidadDto } from './dto/crear-titularidad.dto';

export class FilaPropietarioDto {
  /** Titularidad existente que se corrige; sin id, titular nuevo. */
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsUUID()
  contactoId!: string;

  @IsNumber()
  @Min(0.01)
  @Max(100)
  porcentaje!: number;

  @IsDateString()
  vigenteDesde!: string;
}

export class EditarPropietariosDto {
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FilaPropietarioDto)
  titulares!: FilaPropietarioDto[];
}

/**
 * Titularidades (propietarios) de una propiedad. Requiere sesión en todo.
 *
 * Regla del usuario (2026-12-02): los propietarios se cambian con una
 * compraventa; desde el panel solo un administrador los corrige. Cualquiera
 * puede cargar el primero de una propiedad que todavía no tiene ninguno.
 */
@Controller('titularidades')
export class TitularidadesController {
  constructor(private readonly titularidades: TitularidadesService) {}

  @Get()
  listarPorPropiedad(
    @Query('propiedadId') propiedadId: string,
    @Query('vigentes') vigentes?: string,
  ) {
    return this.titularidades.listarPorPropiedad(propiedadId, {
      soloVigentes: vigentes === 'true',
    });
  }

  @Post()
  async crear(@Body() dto: CrearTitularidadDto, @CurrentUser() usuario: AuthenticatedUser) {
    if (
      !usuario.roles.includes(AccessRole.ADMINISTRADOR) &&
      (await this.titularidades.tienePropietarios(dto.propiedadId))
    ) {
      throw new ForbiddenException(
        'Esta propiedad ya tiene propietarios: solo un administrador los cambia (o se hace con una compraventa).',
      );
    }
    return this.titularidades.crear(dto, usuario.sub);
  }

  /** Editar los propietarios de una vez (corregir, agregar, sacar). */
  @Put('propiedad/:propiedadId')
  @Roles(AccessRole.ADMINISTRADOR)
  editarPropietarios(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Body() dto: EditarPropietariosDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.titularidades.editarPropietarios(propiedadId, dto.titulares, actorId);
  }

  @Post(':id/cerrar')
  @Roles(AccessRole.ADMINISTRADOR)
  cerrar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.titularidades.cerrar(id, actorId);
  }
}

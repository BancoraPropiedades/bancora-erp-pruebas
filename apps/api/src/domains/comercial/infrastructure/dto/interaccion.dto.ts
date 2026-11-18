import { TipoInteraccion } from '@prisma/client';
import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Registro de una interacción (2026-11-12). `fecha` por defecto, ahora. */
export class CrearInteraccionDto {
  @IsUUID()
  contactoId!: string;

  @IsEnum(TipoInteraccion)
  tipo!: TipoInteraccion;

  @IsOptional()
  @IsISO8601({ strict: true })
  fecha?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  resumen!: string;

  @IsOptional()
  @IsUUID()
  consultaId?: string;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;
}

/** Edición por su autor: resumen, tipo o fecha. */
export class ActualizarInteraccionDto {
  @IsOptional()
  @IsEnum(TipoInteraccion)
  tipo?: TipoInteraccion;

  @IsOptional()
  @IsISO8601({ strict: true })
  fecha?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  resumen?: string;
}

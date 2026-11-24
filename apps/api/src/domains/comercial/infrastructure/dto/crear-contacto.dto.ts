import { TipoPersona } from '@prisma/client';
import { IsArray, IsEmail, IsEnum, IsInt, IsOptional, IsString, ValidateIf } from 'class-validator';

/** Alta de Contacto (docs/02_DATABASE_DESIGN.md §5) — la identidad única de personas/empresas. `tipoDocumentoCodigo` se resuelve contra el catálogo `tipo_documento`, igual criterio que el resto de los DTO de alta (ej. CrearOfertaDto). */
export class CrearContactoDto {
  @IsEnum(TipoPersona)
  tipoPersona!: TipoPersona;

  @IsString()
  tipoDocumentoCodigo!: string;

  @IsString()
  numeroDocumento!: string;

  @IsString()
  nombreCompleto!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  telefono?: string;

  @IsOptional()
  @IsString()
  direccionCalle?: string;

  @IsOptional()
  @IsString()
  direccionAltura?: string;

  @IsOptional()
  @IsString()
  direccionBarrio?: string;

  @IsOptional()
  @IsString()
  direccionZona?: string;

  @IsOptional()
  @IsString()
  notas?: string;

  /** Cumpleaños (2026-11-18): día y mes; el año es opcional. `null` lo borra. */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  nacimientoDia?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  nacimientoMes?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  nacimientoAnio?: number | null;

  /** Etiquetas (códigos de `rol_contacto`) con las que nace (2026-11-24). */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  etiquetas?: string[];
}

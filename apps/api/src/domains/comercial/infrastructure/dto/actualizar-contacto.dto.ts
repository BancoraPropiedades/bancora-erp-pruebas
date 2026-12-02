import { IsEmail, IsInt, IsOptional, IsString, ValidateIf } from 'class-validator';

/** Edición básica de Contacto — deliberadamente NO incluye `tipoPersona`/`tipoDocumentoCodigo`/`numeroDocumento` (definen la identidad e invariante de unicidad del Contacto, docs/01_5_DOMAIN_MODEL.md invariante 1; cambiarlos es una operación distinta, fuera de alcance de este slice — ver README de Comercial). */
export class ActualizarContactoDto {
  @IsOptional()
  @IsString()
  nombreCompleto?: string;

  /** DNI y CUIT (2026-12-02): `null` o vacío lo borra; sin mandarlo, no cambia. */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  dni?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  cuit?: string | null;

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
}

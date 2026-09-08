import { IsEmail, IsOptional, IsString } from 'class-validator';

/** Edición básica de Contacto — deliberadamente NO incluye `tipoPersona`/`tipoDocumentoCodigo`/`numeroDocumento` (definen la identidad e invariante de unicidad del Contacto, docs/01_5_DOMAIN_MODEL.md invariante 1; cambiarlos es una operación distinta, fuera de alcance de este slice — ver README de Comercial). */
export class ActualizarContactoDto {
  @IsOptional()
  @IsString()
  nombreCompleto?: string;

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
}

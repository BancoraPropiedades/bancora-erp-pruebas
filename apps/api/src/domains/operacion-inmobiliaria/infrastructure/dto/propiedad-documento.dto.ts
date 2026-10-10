import { CategoriaDocumentoPropiedad } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

/** Campos de texto del multipart que acompañan al archivo. */
export class SubirDocumentoDto {
  @IsOptional()
  @IsEnum(CategoriaDocumentoPropiedad, { message: 'Categoría de documento inválida.' })
  categoria?: CategoriaDocumentoPropiedad;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;
}

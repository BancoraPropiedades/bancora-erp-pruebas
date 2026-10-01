import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsNumber, IsOptional, IsString, IsUrl, MaxLength, Min } from 'class-validator';
import { OPCIONES_URL } from './crear-oferta.dto';

/**
 * Edición de una Oferta vigente. No toca vigencia, operación ni moneda
 * (cambiar de operación es, de hecho, otra Oferta). Un campo ausente no se
 * toca; en los textos, `null` lo vacía. `caracteristicasCodigos`, si viene,
 * reemplaza el conjunto completo de características.
 */
export class ActualizarOfertaDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precio?: number;

  @IsOptional()
  @IsString()
  estadoPublicacionCodigo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  codigoReferencia?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  condicionesComerciales?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  noNegociables?: string | null;

  @IsOptional()
  @IsUrl(OPCIONES_URL, { message: 'El link tiene que ser una URL completa (https://…).' })
  @MaxLength(1000)
  linkPublicacion?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => String)
  caracteristicasCodigos?: string[];
}

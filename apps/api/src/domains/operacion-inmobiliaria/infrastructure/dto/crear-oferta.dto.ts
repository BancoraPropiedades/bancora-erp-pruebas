import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsDateString, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';

/** Alta de Oferta (docs/01_5_DOMAIN_MODEL.md v1.4; docs/02_DATABASE_DESIGN.md §29.6, Patrón B). `vigenteHasta` no se recibe: nace vigente, y se cierra con el endpoint de finalizar. */
export class CrearOfertaDto {
  @IsUUID()
  propiedadId!: string;

  /** Código de `catalogo_valores` para `operacion_oferta` ("venta" | "alquiler"). */
  @IsString()
  operacionCodigo!: string;

  @IsNumber()
  precio!: number;

  @IsString()
  monedaCodigo!: string;

  @IsString()
  estadoPublicacionCodigo!: string;

  @IsOptional()
  @IsString()
  codigoReferencia?: string;

  @IsOptional()
  @IsString()
  condicionesComerciales?: string;

  @IsDateString()
  vigenteDesde!: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => String)
  caracteristicasCodigos?: string[];
}

import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

/** Link de publicación: solo http(s), con protocolo explícito. */
export const OPCIONES_URL = { protocols: ['http', 'https'], require_protocol: true };

/** Alta de Oferta (docs/01_5_DOMAIN_MODEL.md v1.4; docs/02_DATABASE_DESIGN.md §29.6, Patrón B). `vigenteHasta` no se recibe: nace vigente, y se cierra con el endpoint de finalizar. */
export class CrearOfertaDto {
  @IsUUID()
  propiedadId!: string;

  /** Código de `catalogo_valores` para `operacion_oferta` ("venta" | "alquiler"). */
  @IsString()
  operacionCodigo!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precio!: number;

  @IsString()
  monedaCodigo!: string;

  @IsString()
  estadoPublicacionCodigo!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  codigoReferencia?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  condicionesComerciales?: string | null;

  /** Condiciones que el propietario no negocia (2026-09-30). */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  noNegociables?: string | null;

  @IsOptional()
  @IsUrl(OPCIONES_URL, { message: 'El link tiene que ser una URL completa (https://…).' })
  @MaxLength(1000)
  linkPublicacion?: string | null;

  @IsDateString()
  vigenteDesde!: string;

  /** Códigos de `caracteristica_propiedad` (amoblado, acepta_mascotas, apto_credito, …). */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => String)
  caracteristicasCodigos?: string[];
}

import { IsNumber, IsOptional, IsString } from 'class-validator';

/** Edición de una Oferta vigente (precio, estado de publicación, condiciones) — no toca vigencia ni operación/moneda (fuera de alcance de un simple update: cambiar de operación es, de hecho, otra Oferta). */
export class ActualizarOfertaDto {
  @IsOptional()
  @IsNumber()
  precio?: number;

  @IsOptional()
  @IsString()
  estadoPublicacionCodigo?: string;

  @IsOptional()
  @IsString()
  condicionesComerciales?: string;
}

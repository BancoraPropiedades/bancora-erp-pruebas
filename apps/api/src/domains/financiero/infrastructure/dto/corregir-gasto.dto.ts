import { PagadorGasto } from '@prisma/client';
import { IsDateString, IsEnum, IsIn, IsNumber, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

/** Corrección de un Gasto existente — hereda `propiedadId`/`contratoId` de la original, mismo criterio que Cobranza (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md). */
export class CorregirGastoDto {
  @IsDateString()
  fecha!: string;

  @IsOptional()
  @IsString()
  categoriaCodigo?: string;

  @IsNumber()
  @Min(0.01)
  importe!: number;

  @IsString()
  monedaCodigo!: string;

  @IsIn([0, 100])
  porcentajeResponsablePropietario!: number;

  @IsEnum(PagadorGasto)
  pagador!: PagadorGasto;

  @IsOptional()
  @IsUUID()
  carteraOrigenId?: string;

  @IsString()
  @MinLength(3)
  motivo!: string;
}

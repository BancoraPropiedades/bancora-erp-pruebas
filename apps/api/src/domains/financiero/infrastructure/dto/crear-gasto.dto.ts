import { PagadorGasto } from '@prisma/client';
import { IsDateString, IsEnum, IsIn, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

/**
 * Alta de Gasto (docs/02_DATABASE_DESIGN.md §7/§17-ter; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md).
 * `carteraOrigenId` es obligatoria si y solo si `pagador=BANCORA` — validado
 * en el service, no acá (mismo criterio que combinaciones condicionales en
 * el resto del repo). `porcentajeResponsablePropietario` acotado a {0,100}
 * en este slice — el `@IsIn` es el espejo en TypeScript del `CHECK`
 * adicional de la migración, removible junto con él más adelante.
 */
export class CrearGastoDto {
  @IsUUID()
  propiedadId!: string;

  @IsOptional()
  @IsUUID()
  contratoId?: string;

  @IsDateString()
  fecha!: string;

  /** Código de `catalogo_valores` tipo `categoria_movimiento_financiero`. */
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
}

import { IsDateString, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

/**
 * Campos comunes a los cuatro tipos de Movimiento Financiero
 * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección L). No se expone
 * directamente como body de ningún endpoint — cada tipo lo extiende
 * agregando las Carteras que le correspondan (ver `registrar-*.dto.ts`).
 */
export abstract class MovimientoFinancieroBaseDto {
  @IsNumber()
  @Min(0.01)
  importe!: number;

  /** Código de `catalogo_valores` tipo `moneda`. */
  @IsString()
  monedaCodigo!: string;

  /** Fecha del hecho económico — puede diferir de cuándo se carga en el sistema. */
  @IsDateString()
  fecha!: string;

  /** Código de `catalogo_valores` tipo `categoria_movimiento_financiero`. */
  @IsOptional()
  @IsString()
  categoriaCodigo?: string;

  /** Código de `catalogo_valores` tipo `centro_gasto`. */
  @IsOptional()
  @IsString()
  centroGastoCodigo?: string;

  @IsOptional()
  @IsUUID()
  contactoId?: string;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;

  @IsOptional()
  @IsUUID()
  contratoId?: string;

  @IsOptional()
  @IsUUID()
  alquilerId?: string;

  @IsOptional()
  @IsString()
  concepto?: string;

  @IsOptional()
  @IsString()
  referenciaExterna?: string;
}

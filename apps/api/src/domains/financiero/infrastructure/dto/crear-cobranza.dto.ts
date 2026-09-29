import { IsDateString, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

/**
 * Alta de Cobranza (docs/02_DATABASE_DESIGN.md §7; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md).
 * `alquilerId`/`contratoId` son XOR — validado en el service (invariante 4
 * del Domain Model), no acá, mismo criterio que el resto del repo para
 * combinaciones condicionales. `carteraDestinoId` es obligatorio porque
 * toda Cobranza nace con su Movimiento Financiero real (invariante 30).
 */
export class CrearCobranzaDto {
  @IsOptional()
  @IsUUID()
  alquilerId?: string;

  @IsOptional()
  @IsUUID()
  contratoId?: string;

  @IsUUID()
  carteraDestinoId!: string;

  @IsNumber()
  @Min(0.01)
  importe!: number;

  /** Código de `catalogo_valores` tipo `moneda`. */
  @IsString()
  monedaCodigo!: string;

  /** Cuándo entró el dinero. */
  @IsDateString()
  fechaCobro!: string;

  /** A qué mes corresponde económicamente — distinto de `fechaCobro`. Se acepta cualquier fecha del mes; el service la normaliza al día 1. */
  @IsDateString()
  periodoDevengado!: string;

  /** Código de `catalogo_valores` tipo `concepto_cobranza`. */
  @IsString()
  conceptoCodigo!: string;

  /** Código de `catalogo_valores` tipo `metodo_pago`. */
  @IsString()
  metodoPagoCodigo!: string;
}

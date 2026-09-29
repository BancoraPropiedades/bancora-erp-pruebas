import { IsDateString, IsNumber, IsString, IsUUID, Min, MinLength } from 'class-validator';

/**
 * Corrección de una Cobranza existente (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md)
 * — crea una Cobranza nueva (+ su propio Movimiento Financiero) con
 * `ajustaCobranzaId` apuntando a la original; la original nunca se toca.
 * Hereda `alquilerId`/`contratoId` de la Cobranza original — una
 * corrección no puede "mudar" el cobro a otra operación inmobiliaria.
 */
export class CorregirCobranzaDto {
  @IsUUID()
  carteraDestinoId!: string;

  @IsNumber()
  @Min(0.01)
  importe!: number;

  @IsString()
  monedaCodigo!: string;

  @IsDateString()
  fechaCobro!: string;

  @IsDateString()
  periodoDevengado!: string;

  @IsString()
  conceptoCodigo!: string;

  @IsString()
  metodoPagoCodigo!: string;

  /** Explicación humana de por qué se corrige. */
  @IsString()
  @MinLength(3)
  motivo!: string;
}

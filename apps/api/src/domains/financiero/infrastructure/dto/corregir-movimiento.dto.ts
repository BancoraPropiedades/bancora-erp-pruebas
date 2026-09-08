import { TipoMovimientoFinanciero } from '@prisma/client';
import { IsDateString, IsEnum, IsNumber, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

/**
 * Corrección de un Movimiento Financiero existente
 * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección G) — crea un
 * Movimiento nuevo con `ajustaMovimientoId` apuntando al original; el
 * original nunca se toca. `tipo`/importe/Carteras describen el efecto
 * económico real de la corrección, no necesariamente el mismo tipo o las
 * mismas Carteras que el Movimiento original.
 */
export class CorregirMovimientoDto {
  @IsEnum(TipoMovimientoFinanciero)
  tipo!: TipoMovimientoFinanciero;

  @IsNumber()
  @Min(0.01)
  importe!: number;

  @IsString()
  monedaCodigo!: string;

  @IsDateString()
  fecha!: string;

  @IsOptional()
  @IsUUID()
  carteraOrigenId?: string;

  @IsOptional()
  @IsUUID()
  carteraDestinoId?: string;

  /** Explicación humana de por qué se corrige — queda en `concepto` del Movimiento correctivo. */
  @IsString()
  @MinLength(3)
  motivo!: string;
}

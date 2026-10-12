import { EstadoLiquidacion } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsPositive, IsUUID, Max, Min, ValidateIf } from 'class-validator';

/** Generar las Liquidaciones de un mes (todas las propiedades con movimientos, o una). */
export class GenerarLiquidacionesDto {
  @IsInt()
  @Min(2020)
  @Max(2100)
  anio!: number;

  @IsInt()
  @Min(1)
  @Max(12)
  mes!: number;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;
}

/** Moneda y tipo de cambio de un borrador. `tipoCambio: null` lo borra. */
export class ActualizarLiquidacionDto {
  @IsOptional()
  @IsIn(['ARS', 'USD'])
  monedaCodigo?: 'ARS' | 'USD';

  /** Pesos por 1 dólar. */
  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  tipoCambio?: number | null;
}

export class ListarLiquidacionesQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2020)
  @Max(2100)
  anio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  mes?: number;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;

  @IsOptional()
  @IsEnum(EstadoLiquidacion)
  estado?: EstadoLiquidacion;
}

/** Pago al propietario de una Liquidación cerrada. La cartera no hace falta si el neto no es positivo. */
export class PagarLiquidacionDto {
  @IsOptional()
  @IsUUID()
  carteraOrigenId?: string;

  @IsDateString()
  fecha!: string;
}

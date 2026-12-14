import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ReciboItemDto {
  /** Código de `concepto_cobranza` (canon, comision, deposito_garantia, expensas, servicios, otro). */
  @IsString()
  conceptoCodigo!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  descripcion?: string;

  /** Mes al que corresponde (cualquier día del mes). */
  @IsDateString()
  periodo!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  importe!: number;

  /** La cuota de "Por cobrar" que salda (depósito o comisión). */
  @IsOptional()
  @IsUUID()
  cobroProgramadoId?: string;
}

/** Alta y edición de un borrador: se manda el recibo entero (2026-12-14). */
export class GuardarReciboDto {
  @IsDateString()
  fecha!: string;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;

  @IsOptional()
  @IsUUID()
  contratoId?: string;

  /** Quién paga: un contacto, o un nombre libre si es un tercero. */
  @IsOptional()
  @IsUUID()
  contactoId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  pagadorNombre?: string;

  @IsString()
  monedaCodigo!: string;

  @IsOptional()
  @IsString()
  metodoPagoCodigo?: string;

  @IsOptional()
  @IsUUID()
  carteraId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Agregá al menos un concepto al recibo.' })
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ReciboItemDto)
  items!: ReciboItemDto[];
}

export class CobrarReciboDto {
  @IsDateString()
  fechaCobro!: string;

  @IsUUID()
  carteraId!: string;

  @IsString()
  metodoPagoCodigo!: string;
}

export class AnularReciboDto {
  @IsString()
  @Matches(/\S/, { message: 'Indicá por qué se anula.' })
  @MaxLength(300)
  motivo!: string;
}

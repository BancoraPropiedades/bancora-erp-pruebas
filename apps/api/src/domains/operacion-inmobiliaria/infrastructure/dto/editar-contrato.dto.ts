import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { TipoComision } from '@prisma/client';
import { ContratoParteDto } from './crear-contrato.dto';

/**
 * Edición de un contrato (2026-12-02). Todo opcional: lo que no se manda no
 * cambia. `null` borra una fecha de inicio/fin o el depósito. Las partes,
 * si vienen, son la lista completa (se suman o sacan inquilinos, garantes…).
 */
export class EditarContratoDto {
  @IsOptional()
  @IsDateString()
  fechaFirma?: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsDateString()
  fechaInicio?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsDateString()
  fechaFin?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber()
  @Min(0.01)
  depositoImporte?: number | null;

  @IsOptional()
  @IsString()
  depositoMonedaCodigo?: string;

  @IsOptional()
  @IsEnum(TipoComision)
  comisionTipo?: TipoComision;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  @Max(100)
  comisionPorcentaje?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  comisionMonto?: number;

  @IsOptional()
  @IsString()
  comisionMonedaCodigo?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(2, { message: 'Un contrato necesita al menos dos partes.' })
  @ValidateNested({ each: true })
  @Type(() => ContratoParteDto)
  partes?: ContratoParteDto[];
}

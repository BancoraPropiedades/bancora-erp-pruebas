import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
import { PagadorComision, TipoComision } from '@prisma/client';
import { ComisionBeneficiarioDto, ContratoParteDto, DepositoPersonaDto } from './crear-contrato.dto';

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
  @IsEnum(PagadorComision)
  comisionPagador?: PagadorComision;

  /** Si viene, reemplaza la lista de quiénes se quedan con la comisión (vacía = nadie). */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ComisionBeneficiarioDto)
  comisionBeneficiarios?: ComisionBeneficiarioDto[];

  /**
   * Si viene, reemplaza los depósitos: las cuotas todavía pendientes se
   * anulan y se programan las nuevas; las ya cobradas quedan.
   */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DepositoPersonaDto)
  depositos?: DepositoPersonaDto[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(2, { message: 'Un contrato necesita al menos dos partes.' })
  @ValidateNested({ each: true })
  @Type(() => ContratoParteDto)
  partes?: ContratoParteDto[];
}

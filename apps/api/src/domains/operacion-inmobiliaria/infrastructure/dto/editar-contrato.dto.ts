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
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CustodiaDeposito, TipoComision } from '@prisma/client';
import { ComisionBeneficiarioDto, ContratoParteDto, DepositoPersonaDto, HonorarioDto } from './crear-contrato.dto';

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

  /** Comisión de la operación, por quien la paga (2026-12-14). Si viene al editar, es la lista completa. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => HonorarioDto)
  honorarios?: HonorarioDto[];

  /** Quién guarda el depósito. */
  @IsOptional()
  @IsEnum(CustodiaDeposito)
  depositoCustodia?: CustodiaDeposito | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  depositoCustodiaNota?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'Elegí al menos una persona para el contrato.' })
  @ValidateNested({ each: true })
  @Type(() => ContratoParteDto)
  partes?: ContratoParteDto[];
}

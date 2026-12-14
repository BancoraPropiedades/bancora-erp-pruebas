import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CustodiaDeposito, TipoComision, TipoContrato } from '@prisma/client';

/** Una parte del Contrato — Contacto existente + su rol en este Contrato puntual (docs/02_DATABASE_DESIGN.md §6 "contrato_partes"). No duplica datos de identidad del Contacto. */
export class ContratoParteDto {
  @IsUUID()
  contactoId!: string;

  /** Código de `catalogo_valores` tipo `rol_en_contrato` ("propietario"/"vendedor"/"inquilino"/"comprador"/"garante"). */
  @IsString()
  rolCodigo!: string;
}

/**
 * Depósito en garantía de una persona (2026-12-02): cuánto pone, cómo lo
 * paga y en cuántas cuotas mensuales desde el primer vencimiento. Genera la
 * agenda de cobros en Tesorería.
 */
export class ComisionBeneficiarioDto {
  @IsUUID()
  contactoId!: string;

  @IsNumber()
  @Min(0.01)
  @Max(100)
  porcentaje!: number;
}

export class DepositoPersonaDto {
  @IsUUID()
  contactoId!: string;

  @IsNumber()
  @Min(0.01)
  importe!: number;

  @IsString()
  monedaCodigo!: string;

  /** Código de `metodo_pago` (efectivo, transferencia…). */
  @IsOptional()
  @IsString()
  metodoPagoCodigo?: string;

  @IsInt()
  @Min(1)
  @Max(36)
  cuotas!: number;

  @IsDateString()
  primerVencimiento!: string;
}

/**
 * Comisión de la operación a cargo de una parte (2026-12-14): un `importe`,
 * o un `porcentaje` de una `base`; en un pago o en cuotas mensuales.
 */
export class HonorarioDto {
  /** Al editar: el que ya existe. Si no cambió nada, sus cuotas no se tocan. */
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsUUID()
  contactoId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  detalle?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  importe?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(100)
  porcentaje?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  base?: number;

  @IsString()
  monedaCodigo!: string;

  @IsInt()
  @Min(1)
  @Max(36)
  cuotas!: number;

  @IsDateString()
  primerVencimiento!: string;
}

/**
 * Alta de Contrato (docs/02_DATABASE_DESIGN.md §6, ampliado v1.3 con
 * depósito y comisión — microfase de definición de negocio del vertical
 * slice). Deliberadamente NO recibe importe de alquiler ni mecanismo de
 * actualización — esos datos pertenecen a `AlquilerCondicionEconomica`
 * (decisión cerrada, ver docs/02_DATABASE_DESIGN.md v1.3).
 */
export class CrearContratoDto {
  @IsEnum(TipoContrato)
  tipoContrato!: TipoContrato;

  @IsUUID()
  propiedadId!: string;

  @IsDateString()
  fechaFirma!: string;

  /** Requerido en la práctica para locación (validado en el service: sin `fechaInicio` no se puede activar un Alquiler) — nullable a nivel de esquema porque una venta no siempre lo necesita en el mismo sentido. */
  @IsOptional()
  @IsDateString()
  fechaInicio?: string;

  @IsOptional()
  @IsDateString()
  fechaFin?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  depositoImporte?: number;

  /** Código de `catalogo_valores` tipo `moneda` — obligatorio si `depositoImporte` está presente. */
  @IsOptional()
  @IsString()
  depositoMonedaCodigo?: string;

  /**
   * Comisión (2026-12-02): PORCENTAJE (con `comisionPorcentaje`), FIJA por
   * mes de canon cobrado (con `comisionMonto` + `comisionMonedaCodigo`) o
   * NINGUNA. Sin `comisionTipo`, vale el criterio de antes: con porcentaje
   * es porcentual (validado en `resolverComision`).
   */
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

  /** Quiénes se quedan con la comisión y en qué parte (2026-12-10); entre todos, 100 %. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ComisionBeneficiarioDto)
  comisionBeneficiarios?: ComisionBeneficiarioDto[];

  /** Depósito en garantía por persona, en cuotas (2026-12-02). */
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

  /** Las que haya (2026-12-14): se completan después. Activar el Alquiler sí pide propietario e inquilino. */
  @IsArray()
  @ArrayMinSize(1, { message: 'Elegí al menos una persona para el contrato.' })
  @ValidateNested({ each: true })
  @Type(() => ContratoParteDto)
  partes!: ContratoParteDto[];
}

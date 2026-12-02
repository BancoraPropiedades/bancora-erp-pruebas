import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { TipoComision, TipoContrato } from '@prisma/client';

/** Una parte del Contrato — Contacto existente + su rol en este Contrato puntual (docs/02_DATABASE_DESIGN.md §6 "contrato_partes"). No duplica datos de identidad del Contacto. */
export class ContratoParteDto {
  @IsUUID()
  contactoId!: string;

  /** Código de `catalogo_valores` tipo `rol_en_contrato` ("propietario"/"vendedor"/"inquilino"/"comprador"/"garante"). */
  @IsString()
  rolCodigo!: string;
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

  @IsArray()
  @ArrayMinSize(2, {
    message: 'Un Contrato necesita al menos dos partes (ej. Propietario + Inquilino).',
  })
  @ValidateNested({ each: true })
  @Type(() => ContratoParteDto)
  partes!: ContratoParteDto[];
}

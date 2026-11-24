import { Type } from 'class-transformer';
import { TIPOS_OPERACION_CONSULTA } from '@domains/plataforma/domain/catalogo-tipos.const';
import {
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** Persona nueva, cargada solo con lo mínimo (sin documento: queda "Sin documentar", identificada por el teléfono). */
export class ContactoRapidoDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  nombreCompleto!: string;

  @IsString()
  @MinLength(6)
  @MaxLength(40)
  telefono!: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

/**
 * Registro en caliente (2026-11-18, pedido del usuario): alguien llama o
 * escribe por una propiedad y se carga en un paso — la persona (existente
 * o nueva) y su consulta. Va `contactoId` o `contacto`, no los dos.
 */
export class RegistroRapidoDto {
  @ValidateIf((dto: RegistroRapidoDto) => !dto.contacto)
  @IsUUID()
  contactoId?: string;

  @ValidateIf((dto: RegistroRapidoDto) => !dto.contactoId)
  @ValidateNested()
  @Type(() => ContactoRapidoDto)
  contacto?: ContactoRapidoDto;

  @IsIn(TIPOS_OPERACION_CONSULTA, {
    message: 'Elegí qué quiere hacer: comprar, alquilar, vender o poner en alquiler.',
  })
  operacionBuscadaCodigo!: string;

  @IsOptional()
  @IsUUID()
  ofertaId?: string;

  @IsOptional()
  @IsNumber()
  presupuestoMonto?: number;

  @IsOptional()
  @IsString()
  presupuestoMonedaCodigo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  ubicacionBuscada?: string;

  @IsOptional()
  @IsString()
  origenCodigo?: string;

  @IsOptional()
  @IsUUID()
  agenteAsignadoId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  observaciones?: string;
}

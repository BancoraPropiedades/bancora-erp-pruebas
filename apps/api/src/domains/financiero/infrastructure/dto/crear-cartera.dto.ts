import { AmbitoCartera } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

/** Alta de Cartera (docs/01_5_DOMAIN_MODEL.md §1; docs/02_DATABASE_DESIGN.md §7). `contactoId` obligatorio si `ambito=PERSONAL`, prohibido si `EMPRESARIAL` — validado en el service, reforzado por CHECK en la migración. */
export class CrearCarteraDto {
  @IsEnum(AmbitoCartera)
  ambito!: AmbitoCartera;

  @IsOptional()
  @IsUUID()
  contactoId?: string;

  /** Código de `catalogo_valores` tipo `tipo_cartera` (ej. "cuenta_bancaria", "caja"). */
  @IsString()
  tipoCodigo!: string;

  /** Código de `catalogo_valores` tipo `moneda`. */
  @IsString()
  monedaCodigo!: string;

  @IsString()
  @MinLength(2)
  nombre!: string;
}

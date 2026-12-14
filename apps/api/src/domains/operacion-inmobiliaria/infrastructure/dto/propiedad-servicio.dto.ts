import { PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** Servicio de la Propiedad con su cuenta (2026-12-14). Solo el nombre es obligatorio: el resto se completa después. */
export class CrearPropiedadServicioDto {
  /** Luz, Gas, Agua, Internet, Municipal… texto libre con sugerencias. */
  @IsString()
  @Matches(/\S/, { message: 'Indicá qué servicio es.' })
  @MaxLength(60)
  servicio!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  empresa?: string | null;

  /** Número de cuenta, cliente o medidor. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  numeroCuenta?: string | null;

  /** A nombre de quién está. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  titular?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  observaciones?: string | null;
}

/** Un campo ausente no se toca; uno en `null` se vacía. */
export class ActualizarPropiedadServicioDto extends PartialType(CrearPropiedadServicioDto) {}

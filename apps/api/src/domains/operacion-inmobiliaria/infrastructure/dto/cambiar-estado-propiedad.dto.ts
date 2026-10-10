import { EstadoPropiedad } from '@prisma/client';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';

/** Cambio de estado comercial de la Propiedad (disponible, reservada, alquilada, vendida, retirada). */
export class CambiarEstadoPropiedadDto {
  @IsEnum(EstadoPropiedad, { message: `El estado tiene que ser uno de: ${Object.values(EstadoPropiedad).join(', ')}.` })
  estado!: EstadoPropiedad;

  /** Motivo del cambio — obligatorio (decisión del usuario, 2026-10-10): queda en la bitácora. */
  @IsString({ message: 'Contá el motivo del cambio de estado.' })
  @MinLength(3, { message: 'Contá el motivo del cambio de estado.' })
  @MaxLength(2000)
  nota!: string;
}

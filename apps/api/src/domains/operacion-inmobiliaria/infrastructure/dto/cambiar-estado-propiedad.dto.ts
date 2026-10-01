import { EstadoPropiedad } from '@prisma/client';
import { IsEnum } from 'class-validator';

/** Cambio de estado comercial de la Propiedad (disponible, reservada, alquilada, vendida, retirada). */
export class CambiarEstadoPropiedadDto {
  @IsEnum(EstadoPropiedad, { message: `El estado tiene que ser uno de: ${Object.values(EstadoPropiedad).join(', ')}.` })
  estado!: EstadoPropiedad;
}

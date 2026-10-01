import { EstadoPropiedad } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

/** Filtros del listado de Propiedades. Sin parámetros responde igual que antes (todas). */
export class ListarPropiedadesQuery {
  /** Texto libre: calle, barrio o zona. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsEnum(EstadoPropiedad)
  estado?: EstadoPropiedad;
}

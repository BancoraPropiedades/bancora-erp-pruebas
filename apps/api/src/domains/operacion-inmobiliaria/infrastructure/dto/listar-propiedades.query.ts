import { EstadoPropiedad } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

/**
 * Filtros del listado de Propiedades. Sin parámetros responde igual que antes (todas).
 * El precio (2026-10-10) se compara contra las Ofertas vigentes, en la moneda
 * indicada — nunca se mezclan pesos con dólares, por eso exige `moneda`.
 */
export class ListarPropiedadesQuery {
  /** Texto libre: dirección, título interno, etiqueta, barrio, zona o código. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsEnum(EstadoPropiedad)
  estado?: EstadoPropiedad;

  /** Código del catálogo `tipo_propiedad` (casa, departamento, terreno…). */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  tipo?: string;

  /** Con una Oferta vigente de esta operación. */
  @IsOptional()
  @IsIn(['venta', 'alquiler'])
  operacion?: 'venta' | 'alquiler';

  /** Barrio exacto (sin distinguir mayúsculas), como lo devuelve `GET /propiedades/barrios`. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  barrio?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  precioMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  precioMax?: number;

  @IsOptional()
  @IsIn(['USD', 'ARS'])
  moneda?: 'USD' | 'ARS';

  /** `true`: solo las archivadas (2026-11-12); por defecto no se listan. */
  @IsOptional()
  @IsIn(['true', 'false'])
  archivadas?: 'true' | 'false';
}

import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** Tope de resultados por página (y valor por defecto, el mismo que tenía el listado antes de paginarse). */
export const POR_PAGINA_DEFECTO = 50;

/**
 * Filtros del listado de Contactos (2026-10-01, módulo 1c). Todos
 * opcionales: sin parámetros el endpoint responde igual que antes (los
 * primeros 50 por nombre), así los selectores que ya lo usan no cambian.
 */
export class ListarContactosQuery {
  /** Texto libre: nombre, documento, teléfono o email. */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  /** Etiquetas vigentes (códigos de `rol_contacto`), una o varias separadas por coma: con cualquiera de ellas. */
  @IsOptional()
  @IsString()
  @MaxLength(400)
  rol?: string;

  /** "nombre" (alfabético, por defecto) o "recientes" (los últimos dados de alta primero). */
  @IsOptional()
  @IsIn(['nombre', 'recientes'])
  orden?: 'nombre' | 'recientes';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  porPagina?: number;
}

import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { AccionDiferenciaWeb } from '../../domain/diferencias-web';

const ACCIONES: AccionDiferenciaWeb[] = ['importar', 'actualizar_precio', 'cambiar_estado', 'archivar', 'ignorar'];

/** Resolver una diferencia con la web (2026-11-17, punto 6.2 del plan de mejoras). */
export class AplicarDiferenciaWebDto {
  @IsString()
  @MaxLength(200)
  clave!: string;

  @IsIn(ACCIONES, { message: `La acción tiene que ser una de: ${ACCIONES.join(', ')}.` })
  accion!: AccionDiferenciaWeb;

  /** Solo para `cambiar_estado` de una propiedad que la web ya no publica. */
  @IsOptional()
  @IsString()
  estado?: string;
}

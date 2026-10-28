import { IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

/** Campos editables de un Lead que no son transición de estado ni asignación (esas tienen su propio endpoint — docs/02_DATABASE_DESIGN.md §29.13 punto 21). */
export class ActualizarLeadDto {
  @IsOptional()
  prioridadCodigo?: string;

  /** Qué pidió el contacto. `null` o vacío la borra. */
  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @MaxLength(5000)
  descripcion?: string | null;
}

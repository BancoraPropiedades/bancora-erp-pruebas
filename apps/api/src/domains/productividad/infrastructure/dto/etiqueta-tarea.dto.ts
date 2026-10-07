import { ArrayMaxSize, ArrayUnique, IsArray, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';

const COLOR_HEX = /^#[0-9a-fA-F]{6}$/;

export class CrearEtiquetaTareaDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  nombre!: string;

  @Matches(COLOR_HEX, { message: 'El color debe tener el formato #RRGGBB.' })
  color!: string;

  /** Qué significa la etiqueta para el equipo. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  descripcion?: string;
}

export class ActualizarEtiquetaTareaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  nombre?: string;

  @IsOptional()
  @Matches(COLOR_HEX, { message: 'El color debe tener el formato #RRGGBB.' })
  color?: string;

  /** `null` borra la descripción. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  descripcion?: string | null;
}

/** Reemplaza todas las etiquetas (activas) de una Tarea. */
export class AsignarEtiquetasTareaDto {
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  etiquetaIds!: string[];
}

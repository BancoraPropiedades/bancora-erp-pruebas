import { PrioridadTarea } from '@prisma/client';
import { ArrayMaxSize, ArrayUnique, IsArray, IsEnum, IsISO8601, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

/** No incluye `estado` — eso pasa por `PATCH :id/estado` (transición validada aparte). */
export class ActualizarTareaDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  titulo?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsEnum(PrioridadTarea)
  prioridad?: PrioridadTarea;

  @IsOptional()
  @IsUUID()
  asignadoAId?: string;

  @IsOptional()
  @IsISO8601()
  /** `null` quita el vencimiento (y el evento de Google Calendar asociado). */
  fechaVencimiento?: string | null;

  /** "Recordarme" (ISO 8601 con zona). `null` lo quita. */
  @IsOptional()
  @IsISO8601({ strict: true })
  recordatorioAt?: string | null;

  @IsOptional()
  @IsUUID()
  contactoId?: string;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;

  @IsOptional()
  @IsUUID()
  contratoId?: string;

  /** Etiquetas del catálogo compartido (ver `etiquetas-tarea`). */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  etiquetaIds?: string[];
}

import { PrioridadTarea } from '@prisma/client';
import { ArrayMaxSize, ArrayUnique, IsArray, IsEnum, IsISO8601, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

/** El estado inicial ("pendiente") lo fija el service, no el cliente. */
export class CrearTareaDto {
  @IsString()
  @MinLength(1)
  titulo!: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsEnum(PrioridadTarea)
  prioridad?: PrioridadTarea;

  @IsUUID()
  asignadoAId!: string;

  @IsOptional()
  @IsISO8601()
  fechaVencimiento?: string;

  /** "Recordarme": fecha y hora (ISO 8601 con zona). */
  @IsOptional()
  @IsISO8601({ strict: true })
  recordatorioAt?: string;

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

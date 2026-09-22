import { IsInt, IsISO8601, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

/** El estado inicial ("planificado") lo fija el service, no el cliente. */
export class CrearEventoAgendaDto {
  /** Código de `catalogo_valores` para el tipo `tipo_evento_agenda` (visita/firma/llamado/vencimiento/reunion). */
  @IsString()
  tipoEventoCodigo!: string;

  @IsString()
  @MinLength(1)
  titulo!: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsISO8601()
  fechaHora!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  duracionMinutos?: number;

  @IsUUID()
  agenteAsignadoId!: string;

  @IsOptional()
  @IsUUID()
  contactoId?: string;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;

  @IsOptional()
  @IsUUID()
  contratoId?: string;
}

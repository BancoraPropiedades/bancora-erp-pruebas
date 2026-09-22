import { IsInt, IsISO8601, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

/** No incluye `estado` — eso pasa por `PATCH :id/estado` o `POST :id/reprogramar`. */
export class ActualizarEventoAgendaDto {
  @IsOptional()
  @IsString()
  tipoEventoCodigo?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  titulo?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsISO8601()
  fechaHora?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  duracionMinutos?: number;

  @IsOptional()
  @IsUUID()
  agenteAsignadoId?: string;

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

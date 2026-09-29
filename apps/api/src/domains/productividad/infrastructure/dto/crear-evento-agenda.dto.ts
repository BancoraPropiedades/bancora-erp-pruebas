import { IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

/** Un evento nace vigente: Confirmado (por defecto) o Tentativo, igual que en Google Calendar. */
export class CrearEventoAgendaDto {
  @IsOptional()
  @IsIn(['CONFIRMADO', 'TENTATIVO'])
  estado?: 'CONFIRMADO' | 'TENTATIVO';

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

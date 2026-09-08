import { IsBoolean, IsInt, IsNumber, IsOptional, IsString } from 'class-validator';

/**
 * Edición humana de los campos de necesidad de una Consulta (no toca
 * `leadId`/`ofertaId`/`estado` — cada uno tiene su propio endpoint). Todo
 * campo con proveniencia que llegue acá se marca HUMAN_CONFIRMED por el
 * service: es la persona editando, no una automatización.
 */
export class ActualizarConsultaDto {
  @IsOptional()
  @IsString()
  operacionBuscadaCodigo?: string;

  @IsOptional()
  @IsNumber()
  presupuestoMonto?: number;

  @IsOptional()
  @IsString()
  presupuestoMonedaCodigo?: string;

  @IsOptional()
  @IsString()
  ubicacionBuscada?: string;

  @IsOptional()
  @IsInt()
  ambientes?: number;

  @IsOptional()
  @IsInt()
  dormitorios?: number;

  @IsOptional()
  @IsInt()
  banos?: number;

  @IsOptional()
  @IsNumber()
  superficieM2?: number;

  @IsOptional()
  @IsBoolean()
  cochera?: boolean;

  @IsOptional()
  @IsString()
  observaciones?: string;

  @IsOptional()
  @IsString()
  estadoCodigo?: string;

  @IsOptional()
  @IsString()
  proximaAccion?: string;

  @IsOptional()
  @IsString()
  proximaAccionFecha?: string;
}

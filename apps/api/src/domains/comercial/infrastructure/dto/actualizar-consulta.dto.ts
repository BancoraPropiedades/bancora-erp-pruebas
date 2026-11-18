import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/**
 * Edición de una Consulta: qué busca, prioridad, origen y próxima acción
 * (estado, agente y oferta tienen su propio endpoint). Todo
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

  /** `null` o vacío las borra; el texto anterior queda en el historial. */
  @IsOptional()
  @ValidateIf((_, valor) => valor !== null)
  @IsString()
  @MaxLength(5000)
  observaciones?: string | null;

  @IsOptional()
  @IsString()
  prioridadCodigo?: string;

  @IsOptional()
  @IsString()
  origenCodigo?: string;

  @IsOptional()
  @IsString()
  proximaAccion?: string;

  @IsOptional()
  @IsString()
  proximaAccionFecha?: string;
}

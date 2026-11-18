import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * Alta de una Consulta (2026-11-18: absorbió al Lead — lleva qué busca y
 * quién la sigue). Arranca siempre en "nueva"; el agente, si no se indica,
 * es quien la carga. Los campos que
 * tienen proveniencia (docs/02_DATABASE_DESIGN.md §29.10) se marcan acá
 * como HUMAN_CONFIRMED por el `ConsultasService`, porque este endpoint es
 * carga humana directa — no el pipeline de importación (fuera de alcance
 * de esta etapa).
 */
export class CrearConsultaDto {
  @IsUUID()
  contactoId!: string;

  /** Día de la consulta (sin indicar: hoy). */
  @IsOptional()
  @IsDateString()
  fecha?: string;

  /** De dónde vino el cliente (catálogo `origen_lead`). */
  @IsOptional()
  @IsString()
  origenCodigo?: string;

  @IsOptional()
  @IsString()
  prioridadCodigo?: string;

  @IsOptional()
  @IsUUID()
  agenteAsignadoId?: string;

  /** Propiedad (oferta) por la que preguntó, si fue por una puntual. */
  @IsOptional()
  @IsUUID()
  ofertaId?: string;

  @IsOptional()
  @IsString()
  canalOrigenCodigo?: string;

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
  @MaxLength(5000)
  observaciones?: string;

  @IsOptional()
  @IsString()
  proximaAccion?: string;

  @IsOptional()
  @IsDateString()
  proximaAccionFecha?: string;

  /** Códigos de `caracteristica_propiedad` (Patrón D — compartido con Oferta). */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => String)
  caracteristicasCodigos?: string[];
}

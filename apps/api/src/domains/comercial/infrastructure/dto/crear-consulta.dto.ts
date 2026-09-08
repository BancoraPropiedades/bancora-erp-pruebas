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
} from 'class-validator';

/**
 * Creación manual de una Consulta (docs/01_5_DOMAIN_MODEL.md v1.4: puede
 * existir sin Lead — `leadId` es opcional a propósito). Los campos que
 * tienen proveniencia (docs/02_DATABASE_DESIGN.md §29.10) se marcan acá
 * como HUMAN_CONFIRMED por el `ConsultasService`, porque este endpoint es
 * carga humana directa — no el pipeline de importación (fuera de alcance
 * de esta etapa).
 */
export class CrearConsultaDto {
  @IsUUID()
  contactoId!: string;

  @IsOptional()
  @IsUUID()
  leadId?: string;

  @IsDateString()
  fecha!: string;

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
  observaciones?: string;

  /** Códigos de `caracteristica_propiedad` (Patrón D — compartido con Oferta). */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Type(() => String)
  caracteristicasCodigos?: string[];
}

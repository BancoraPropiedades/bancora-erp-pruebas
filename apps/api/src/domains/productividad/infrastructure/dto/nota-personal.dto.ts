import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { COLORES_NOTA, MAX_ITEMS, MAX_TEXTO_ITEM } from '../../domain/nota-personal';

export class ItemNotaDto {
  @IsString()
  @MaxLength(MAX_TEXTO_ITEM)
  texto!: string;

  @IsOptional()
  @IsBoolean()
  hecho?: boolean;
}

/** Nota nueva: de texto (`contenido`) o lista (`items`). */
export class CrearNotaPersonalDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  titulo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  contenido?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => ItemNotaDto)
  items?: ItemNotaDto[];

  @IsOptional()
  @IsIn(COLORES_NOTA)
  color?: string;

  @IsOptional()
  @IsBoolean()
  fijada?: boolean;

  @IsOptional()
  @IsUUID()
  contactoId?: string;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;
}

/** Cambios parciales. `null` en color, vínculos o items los quita (items null = pasa a nota de texto). */
export class ActualizarNotaPersonalDto {
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(200)
  titulo?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(20_000)
  contenido?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => ItemNotaDto)
  items?: ItemNotaDto[] | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(COLORES_NOTA)
  color?: string | null;

  @IsOptional()
  @IsBoolean()
  fijada?: boolean;

  @IsOptional()
  @IsBoolean()
  archivada?: boolean;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  contactoId?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  propiedadId?: string | null;
}

export class ListarNotasPersonalesQuery {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  archivadas?: 'true' | 'false';

  @IsOptional()
  @IsUUID()
  contactoId?: string;

  @IsOptional()
  @IsUUID()
  propiedadId?: string;
}

/** Sin `indices`: la nota entera es una Tarea. Con `indices`: una Tarea por ítem de la lista. */
export class ConvertirNotaEnTareaDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @IsInt({ each: true })
  @Min(0, { each: true })
  indices?: number[];
}

import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsOptional, IsString, Matches, MinLength, ValidateNested } from 'class-validator';
import { TIPOS_SLIDE, type TipoSlide } from '@domains/productividad/domain/slide-blueprint';

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export class SlideBlueprintDto {
  @IsIn(TIPOS_SLIDE)
  tipo!: TipoSlide;

  @IsString()
  @MinLength(1)
  etiqueta!: string;
}

/** Alta de PlantillaPresentacion — colores en hex (`#RRGGBB`, lo que ya entiende `pptxgenjs`) y `slides` como blueprint fijo (ver domain/slide-blueprint.ts). */
export class CrearPlantillaPresentacionDto {
  @IsString()
  @MinLength(1)
  nombre!: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @Matches(HEX_COLOR, { message: 'colorPrimario debe ser un hex de 6 dígitos, ej. #1B2A4A.' })
  colorPrimario!: string;

  @Matches(HEX_COLOR, { message: 'colorSecundario debe ser un hex de 6 dígitos, ej. #FFFFFF.' })
  colorSecundario!: string;

  @Matches(HEX_COLOR, { message: 'colorAcento debe ser un hex de 6 dígitos, ej. #C9A24B.' })
  colorAcento!: string;

  @IsString()
  @MinLength(1)
  fuenteTitulo!: string;

  @IsString()
  @MinLength(1)
  fuenteTexto!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SlideBlueprintDto)
  slides!: SlideBlueprintDto[];
}

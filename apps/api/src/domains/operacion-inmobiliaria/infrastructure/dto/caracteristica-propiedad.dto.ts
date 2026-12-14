import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Característica libre de la Propiedad (2026-12-14): un nombre y, si hace falta, un valor ("Pileta" / "climatizada"). */
export class CaracteristicaPropiedadDto {
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  valor?: string | null;
}

import { IsString, MaxLength, MinLength } from 'class-validator';

/** Nota manual en la bitácora de la Propiedad. */
export class CrearNotaPropiedadDto {
  @IsString()
  @MinLength(1, { message: 'La nota no puede estar vacía.' })
  @MaxLength(2000)
  texto!: string;
}

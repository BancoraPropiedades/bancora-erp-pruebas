import { IsString, MaxLength, MinLength } from 'class-validator';

/** Largo mínimo de contraseña — mismo criterio que `scripts/crear-usuario.ts`. */
export const LARGO_MINIMO_PASSWORD = 10;

/** Cambio de la contraseña propia (Usuario de la sesión). */
export class CambiarPasswordDto {
  @IsString()
  @MinLength(1)
  passwordActual!: string;

  @IsString()
  @MinLength(LARGO_MINIMO_PASSWORD, { message: `La contraseña nueva debe tener al menos ${LARGO_MINIMO_PASSWORD} caracteres.` })
  @MaxLength(200)
  passwordNueva!: string;
}

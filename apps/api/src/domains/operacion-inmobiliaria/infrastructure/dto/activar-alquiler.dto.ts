import { IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

/**
 * Activación de Alquiler (docs/02_DATABASE_DESIGN.md §6 "alquileres"/
 * "alquiler_condiciones_economicas"). La activación es un único evento: la
 * creación del registro de Alquiler junto con su primera condición
 * económica — no existe un estado "programado" intermedio (decisión
 * cerrada de la microfase de definición de negocio).
 */
export class ActivarAlquilerDto {
  @IsNumber()
  @Min(0.01)
  monto!: number;

  /** Código de `catalogo_valores` tipo `moneda`. */
  @IsString()
  monedaCodigo!: string;

  /** Código de `catalogo_valores` tipo `indice_actualizacion` ("icl"/"ipc"/"ninguno"). Opcional: un Alquiler puede no tener mecanismo de actualización pactado todavía. */
  @IsOptional()
  @IsString()
  indiceActualizacionCodigo?: string;

  @IsInt()
  @Min(1)
  @Max(31)
  diaVencimiento!: number;
}

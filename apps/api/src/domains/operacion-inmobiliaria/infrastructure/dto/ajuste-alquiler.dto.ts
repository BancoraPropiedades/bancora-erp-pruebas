import { IsIn, IsInt, IsISO8601, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** Cómo aumenta un alquiler (2026-12-02). */
export class ConfigurarAjusteDto {
  @IsIn(['icl', 'ipc', 'porcentaje_fijo', 'ninguno'])
  indiceCodigo!: 'icl' | 'ipc' | 'porcentaje_fijo' | 'ninguno';

  /** Cada cuántos meses (3, 4, 6, 12…). */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24)
  frecuenciaMeses?: number;

  /** Solo con porcentaje fijo. */
  @IsOptional()
  @IsNumber()
  @Min(0.01)
  @Max(1000)
  porcentaje?: number;
}

/** Confirmar un aumento: desde qué fecha y con qué monto. */
export class ConfirmarAjusteDto {
  @IsISO8601({ strict: true })
  fecha!: string;

  @IsNumber()
  @Min(0.01)
  monto!: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  nota?: string;
}

/** Carga manual del valor de un índice. */
export class CargarIndiceDto {
  @IsIn(['ipc', 'icl'])
  indice!: 'ipc' | 'icl';

  /** IPC: cualquier día del mes (se guarda como el 1°). ICL: el día. */
  @IsISO8601({ strict: true })
  fecha!: string;

  @IsNumber()
  @Min(0.000001)
  valor!: number;
}

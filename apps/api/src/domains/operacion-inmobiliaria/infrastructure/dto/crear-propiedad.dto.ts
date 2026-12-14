import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

/**
 * Alta de Propiedad (docs/02_DATABASE_DESIGN.md §6, ampliada 2026-09-30 con
 * los datos operativos que pidió el cliente). `tipoPropiedadCodigo` y
 * `expensasMonedaCodigo` se resuelven contra sus catálogos, mismo criterio
 * que el resto de los DTO de alta. El valor (precio) no vive acá: es de la
 * Oferta, que es la comercialización de la Propiedad.
 */
export class CrearPropiedadDto {
  @IsString()
  tipoPropiedadCodigo!: string;

  /** Cómo la llama el equipo, ej. "Nuba" (2026-12-14). */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  tituloInterno?: string | null;

  /** Etiquetas para buscarla (2026-12-14). Si viene, reemplaza la lista. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  etiquetas?: string[];

  /** Texto libre con sugerencias: "Gas natural", "Losa radiante"… */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  calefaccion?: string | null;

  /** `false` vacía el monto de expensas; cargar un monto la pone en `true`. */
  @IsOptional()
  @IsBoolean()
  pagaExpensas?: boolean | null;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  direccionCalle!: string;

  /** Altura o "s/n" — obligatoria también para terrenos (columna NOT NULL). */
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  direccionAltura!: string;

  /** Piso/departamento, ej. "3° B". */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  direccionUnidad?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  direccionBarrio?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  direccionZona?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  m2Cubiertos?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  m2Totales?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  dormitorios?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  banos?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  ambientes?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  cocheras?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  descripcion?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  expensasMonto?: number | null;

  /** Obligatoria si se informa `expensasMonto` (validado en el service). */
  @IsOptional()
  @IsString()
  expensasMonedaCodigo?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  servicios?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  ubicacionLlaves?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  instruccionesAcceso?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notasInternas?: string | null;

  /**
   * Características FÍSICAS del inmueble (códigos de `caracteristica_propiedad`:
   * pileta, parrilla, calefacción…). Si viene, reemplaza el conjunto. Las
   * comerciales (amoblado, acepta mascotas, apto crédito) van en la Oferta.
   */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  caracteristicasCodigos?: string[];
}

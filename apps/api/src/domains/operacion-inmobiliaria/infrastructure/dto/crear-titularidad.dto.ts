import { IsDateString, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Alta de Titularidad (docs/01_5_DOMAIN_MODEL.md §2, §16 de docs/02_DATABASE_DESIGN.md) — entidad explícita, distinta de la Asignación de Rol Propietario. */
export class CrearTitularidadDto {
  @IsUUID()
  propiedadId!: string;

  @IsUUID()
  contactoId!: string;

  /** VO Porcentaje de titularidad — (0, 100]. La suma de porcentajes vigentes de la Propiedad no puede superar 100% (invariante 14), validado en el service. */
  @IsNumber()
  @Min(0.01)
  @Max(100)
  porcentaje!: number;

  /** Si se omite, nace vigente desde hoy. */
  @IsOptional()
  @IsDateString()
  vigenteDesde?: string;
}

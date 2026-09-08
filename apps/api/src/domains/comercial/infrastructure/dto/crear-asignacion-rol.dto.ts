import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

/** Alta de Asignación de Rol (docs/01_5_DOMAIN_MODEL.md §2). `rolCodigo` se resuelve contra el catálogo `rol_contacto` — nunca el mismo catálogo que `rol_en_contrato` de ContratoParte, son dos preguntas de negocio distintas (docs/02_DATABASE_DESIGN.md §6). */
export class CrearAsignacionRolDto {
  @IsUUID()
  contactoId!: string;

  @IsString()
  rolCodigo!: string;

  /** Si se omite, nace vigente desde hoy. */
  @IsOptional()
  @IsDateString()
  vigenteDesde?: string;
}

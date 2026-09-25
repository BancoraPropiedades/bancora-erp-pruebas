import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

/** Un Lead siempre requiere Contacto y origen (docs/01_5_DOMAIN_MODEL.md v1.4). El estado inicial ("nuevo") lo fija el service, no el cliente. */
export class CrearLeadDto {
  @IsUUID()
  contactoId!: string;

  /** Código de `catalogo_valores` para el tipo `origen_lead` (ej. "whatsapp", "referido"). */
  @IsString()
  @MinLength(1)
  origenCodigo!: string;

  @IsOptional()
  @IsString()
  prioridadCodigo?: string;

  @IsOptional()
  @IsUUID()
  agenteAsignadoId?: string;
}

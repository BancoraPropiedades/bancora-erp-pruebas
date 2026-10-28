import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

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

  /** Obligatorio desde 2026-10-28 (pedido del usuario): un Lead sin agente queda sin nadie que lo siga. */
  @IsUUID()
  agenteAsignadoId!: string;

  /** Qué pidió el contacto (texto libre). Opcional en la API: las altas automáticas pueden no tenerlo. */
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  descripcion?: string;
}

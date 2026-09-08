import { IsUUID } from 'class-validator';

/** Registra interés explícito de una Consulta en una Oferta — "referencia de lectura/asociación" (docs/01_SYSTEM_ARCHITECTURE.md §7.5), no un match calculado. */
export class VincularOfertaConsultaDto {
  @IsUUID()
  ofertaId!: string;
}

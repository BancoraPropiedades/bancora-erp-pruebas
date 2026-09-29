import { IsIn, IsOptional, IsString } from 'class-validator';

export const ESTADOS_CAMBIABLES = ['CONFIRMADO', 'TENTATIVO', 'CANCELADO', 'REALIZADO', 'NO_REALIZADO'] as const;
export type EstadoCambiable = (typeof ESTADOS_CAMBIABLES)[number];

/** Todo menos REPROGRAMADO, que tiene su propio endpoint (`POST :id/reprogramar`) porque además crea un evento nuevo. */
export class CambiarEstadoEventoAgendaDto {
  @IsIn(ESTADOS_CAMBIABLES)
  estado!: EstadoCambiable;

  @IsOptional()
  @IsString()
  resultadoNotas?: string;
}

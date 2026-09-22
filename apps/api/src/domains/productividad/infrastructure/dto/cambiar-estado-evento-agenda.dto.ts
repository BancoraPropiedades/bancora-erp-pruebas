import { IsIn, IsOptional, IsString } from 'class-validator';

/** Solo REALIZADO/NO_REALIZADO pasan por acá — REPROGRAMADO tiene su propio endpoint (`POST :id/reprogramar`), porque además crea un evento nuevo. */
export class CambiarEstadoEventoAgendaDto {
  @IsIn(['REALIZADO', 'NO_REALIZADO'])
  estado!: 'REALIZADO' | 'NO_REALIZADO';

  @IsOptional()
  @IsString()
  resultadoNotas?: string;
}

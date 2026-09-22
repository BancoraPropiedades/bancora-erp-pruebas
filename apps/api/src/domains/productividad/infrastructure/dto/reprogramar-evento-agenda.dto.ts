import { IsISO8601 } from 'class-validator';

export class ReprogramarEventoAgendaDto {
  @IsISO8601()
  nuevaFechaHora!: string;
}

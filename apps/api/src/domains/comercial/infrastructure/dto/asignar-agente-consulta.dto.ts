import { IsUUID } from 'class-validator';

export class AsignarAgenteConsultaDto {
  @IsUUID()
  agenteAsignadoId!: string;
}

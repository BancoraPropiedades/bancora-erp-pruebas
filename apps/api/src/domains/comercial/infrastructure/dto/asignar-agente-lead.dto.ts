import { IsUUID } from 'class-validator';

export class AsignarAgenteLeadDto {
  @IsUUID()
  agenteAsignadoId!: string;
}

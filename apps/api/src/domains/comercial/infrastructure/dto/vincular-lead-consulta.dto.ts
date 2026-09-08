import { IsUUID } from 'class-validator';

/** Asocia una Consulta existente a un Lead (ej. cuando dos consultas sueltas resultan ser el mismo interés real — juicio de negocio, no automático). */
export class VincularLeadConsultaDto {
  @IsUUID()
  leadId!: string;
}

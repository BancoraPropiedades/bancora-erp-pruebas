import { IsString, MinLength } from 'class-validator';

/** Texto libre que el agente escribe sobre una Consulta — se manda a Gemini para sugerir los campos estructurados, nunca se persiste directamente (docs de este módulo: alta manual sigue siendo la única vía de escritura). */
export class ExtraerDetalleConsultaDto {
  @IsString()
  @MinLength(1)
  detalle!: string;
}

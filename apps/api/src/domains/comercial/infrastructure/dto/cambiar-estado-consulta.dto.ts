import { IsOptional, IsString } from 'class-validator';

/** `motivoPerdidaCodigo` es obligatorio solo al pasar a "perdida" — lo valida `validarMotivoPerdida`, no este DTO. */
export class CambiarEstadoConsultaDto {
  @IsString()
  estadoCodigo!: string;

  @IsOptional()
  @IsString()
  motivoPerdidaCodigo?: string;
}

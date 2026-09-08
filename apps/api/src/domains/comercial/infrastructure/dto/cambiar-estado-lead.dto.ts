import { IsOptional, IsString } from 'class-validator';

/** motivoPerdidaCodigo es obligatorio solo cuando el estado destino es "perdido" — lo valida `validarMotivoPerdida`, no este DTO. */
export class CambiarEstadoLeadDto {
  @IsString()
  estadoCodigo!: string;

  @IsOptional()
  @IsString()
  motivoPerdidaCodigo?: string;
}

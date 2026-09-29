import { EstadoTarea } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class CambiarEstadoTareaDto {
  @IsEnum(EstadoTarea)
  estado!: EstadoTarea;
}

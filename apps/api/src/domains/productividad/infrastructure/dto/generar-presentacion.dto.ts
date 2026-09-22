import { IsString, IsUUID, MinLength } from 'class-validator';

/** Generar una Presentacion a partir de una plantilla + una idea en texto libre — la IA redacta el contenido, `PresentacionesService` arma el .pptx. */
export class GenerarPresentacionDto {
  @IsUUID()
  plantillaId!: string;

  @IsString()
  @MinLength(3)
  titulo!: string;

  @IsString()
  @MinLength(10, { message: 'idea debe tener al menos 10 caracteres — la IA necesita algo de contexto real para redactar.' })
  idea!: string;
}

import { IsIn } from 'class-validator';
import { CAMPOS_CON_PROVENIENCIA, type CampoConProveniencia } from '@domains/comercial/domain/consulta-proveniencia';

/** Confirma (o corrige y confirma) un campo con proveniencia — la única transición manual de proveniencia (docs/00_6_DATA_PHILOSOPHY.md §18.6). */
export class ConfirmarCampoConsultaDto {
  @IsIn(CAMPOS_CON_PROVENIENCIA)
  campo!: CampoConProveniencia;
}

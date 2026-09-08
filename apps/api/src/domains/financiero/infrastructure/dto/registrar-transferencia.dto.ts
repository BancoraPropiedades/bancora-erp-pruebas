import { IsUUID } from 'class-validator';
import { MovimientoFinancieroBaseDto } from './movimiento-financiero-base.dto';

/** Alta de una transferencia — una única fila con Cartera de origen y de destino simultáneas, nunca dos filas (invariante 18 del Domain Model). */
export class RegistrarTransferenciaDto extends MovimientoFinancieroBaseDto {
  @IsUUID()
  carteraOrigenId!: string;

  @IsUUID()
  carteraDestinoId!: string;
}

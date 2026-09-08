import { IsUUID } from 'class-validator';
import { MovimientoFinancieroBaseDto } from './movimiento-financiero-base.dto';

/** Alta de un ingreso — dinero que entra a una Cartera (docs/02_DATABASE_DESIGN.md §7). */
export class RegistrarIngresoDto extends MovimientoFinancieroBaseDto {
  @IsUUID()
  carteraDestinoId!: string;
}

import { IsUUID } from 'class-validator';
import { MovimientoFinancieroBaseDto } from './movimiento-financiero-base.dto';

/** Alta de un egreso — dinero que sale de una Cartera (docs/02_DATABASE_DESIGN.md §7). Sujeto a la invariante de saldo nunca negativo (invariante 28 del Domain Model). */
export class RegistrarEgresoDto extends MovimientoFinancieroBaseDto {
  @IsUUID()
  carteraOrigenId!: string;
}

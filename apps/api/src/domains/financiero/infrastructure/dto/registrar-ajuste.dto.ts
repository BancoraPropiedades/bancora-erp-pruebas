import { IsOptional, IsUUID } from 'class-validator';
import { MovimientoFinancieroBaseDto } from './movimiento-financiero-base.dto';

/**
 * Alta de un ajuste — diferencias reales de conciliación/redondeo, nunca
 * un atajo para corregir un Movimiento cargado mal (eso es
 * `POST /financiero/movimientos/:id/corregir`, ver `CorregirMovimientoDto`
 * y docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección G/N.6).
 *
 * Exige al menos una Cartera (origen y/o destino) — la combinación válida
 * exacta la valida `validarCoherenciaTipoCartera` en el service, no acá.
 */
export class RegistrarAjusteDto extends MovimientoFinancieroBaseDto {
  @IsOptional()
  @IsUUID()
  carteraOrigenId?: string;

  @IsOptional()
  @IsUUID()
  carteraDestinoId?: string;
}

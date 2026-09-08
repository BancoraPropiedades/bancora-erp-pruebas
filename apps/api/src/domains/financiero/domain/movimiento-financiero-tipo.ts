import { TipoMovimientoFinanciero } from '@prisma/client';

export type ValidacionCoherencia = { valido: true } | { valido: false; motivo: string };

/**
 * Espejo, en TypeScript, del `CHECK` de coherencia `tipo` ↔ Carteras
 * presentes que vive en la migración (docs/02_DATABASE_DESIGN.md §7;
 * docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección J) — invariante 18
 * del Domain Model: una transferencia es su propio tipo, con Cartera de
 * origen y destino simultáneas, nunca dos filas simuladas de
 * ingreso+egreso. Se valida acá primero para poder fallar rápido, con un
 * mensaje de negocio claro, antes de abrir una transacción — la base de
 * datos sigue siendo la garantía final, no esta función.
 */
export function validarCoherenciaTipoCartera(
  tipo: TipoMovimientoFinanciero,
  carteraOrigenId: string | null | undefined,
  carteraDestinoId: string | null | undefined,
): ValidacionCoherencia {
  const tieneOrigen = Boolean(carteraOrigenId);
  const tieneDestino = Boolean(carteraDestinoId);

  switch (tipo) {
    case TipoMovimientoFinanciero.INGRESO:
      if (!tieneDestino || tieneOrigen) {
        return { valido: false, motivo: 'Un INGRESO exige exactamente una Cartera de destino y no admite Cartera de origen.' };
      }
      break;
    case TipoMovimientoFinanciero.EGRESO:
      if (!tieneOrigen || tieneDestino) {
        return { valido: false, motivo: 'Un EGRESO exige exactamente una Cartera de origen y no admite Cartera de destino.' };
      }
      break;
    case TipoMovimientoFinanciero.TRANSFERENCIA:
      if (!tieneOrigen || !tieneDestino) {
        return { valido: false, motivo: 'Una TRANSFERENCIA exige Cartera de origen y de destino simultáneas.' };
      }
      if (carteraOrigenId === carteraDestinoId) {
        return { valido: false, motivo: 'Una TRANSFERENCIA no puede tener la misma Cartera como origen y como destino.' };
      }
      break;
    case TipoMovimientoFinanciero.AJUSTE:
      if (!tieneOrigen && !tieneDestino) {
        return { valido: false, motivo: 'Un AJUSTE exige al menos una Cartera (de origen y/o de destino).' };
      }
      break;
  }
  return { valido: true };
}

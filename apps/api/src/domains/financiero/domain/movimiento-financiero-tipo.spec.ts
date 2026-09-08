import { TipoMovimientoFinanciero } from '@prisma/client';
import { validarCoherenciaTipoCartera } from './movimiento-financiero-tipo';

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';

describe('validarCoherenciaTipoCartera', () => {
  describe('INGRESO', () => {
    it('válido con solo destino', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.INGRESO, undefined, B)).toEqual({ valido: true });
    });
    it('inválido sin destino', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.INGRESO, undefined, undefined).valido).toBe(false);
    });
    it('inválido si además tiene origen', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.INGRESO, A, B).valido).toBe(false);
    });
  });

  describe('EGRESO', () => {
    it('válido con solo origen', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.EGRESO, A, undefined)).toEqual({ valido: true });
    });
    it('inválido sin origen', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.EGRESO, undefined, undefined).valido).toBe(false);
    });
    it('inválido si además tiene destino', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.EGRESO, A, B).valido).toBe(false);
    });
  });

  describe('TRANSFERENCIA', () => {
    it('válida con origen y destino distintos', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.TRANSFERENCIA, A, B)).toEqual({ valido: true });
    });
    it('inválida si falta origen o destino', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.TRANSFERENCIA, A, undefined).valido).toBe(false);
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.TRANSFERENCIA, undefined, B).valido).toBe(false);
    });
    it('inválida si origen y destino son la misma Cartera', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.TRANSFERENCIA, A, A).valido).toBe(false);
    });
  });

  describe('AJUSTE', () => {
    it('válido con solo origen', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.AJUSTE, A, undefined)).toEqual({ valido: true });
    });
    it('válido con solo destino', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.AJUSTE, undefined, B)).toEqual({ valido: true });
    });
    it('válido con ambas', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.AJUSTE, A, B)).toEqual({ valido: true });
    });
    it('inválido sin ninguna Cartera', () => {
      expect(validarCoherenciaTipoCartera(TipoMovimientoFinanciero.AJUSTE, undefined, undefined).valido).toBe(false);
    });
  });
});

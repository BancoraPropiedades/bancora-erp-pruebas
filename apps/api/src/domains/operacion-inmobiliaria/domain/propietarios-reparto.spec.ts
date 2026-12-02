import { repartirPorcentaje } from './propietarios';

describe('compraventa: reparto del porcentaje vendido entre compradores', () => {
  it('partes iguales y la suma da exacto', () => {
    expect(repartirPorcentaje(100, 1)).toEqual([100]);
    expect(repartirPorcentaje(100, 2)).toEqual([50, 50]);
    expect(repartirPorcentaje(100, 3)).toEqual([33.33, 33.33, 33.34]);
    expect(repartirPorcentaje(50, 3).reduce((a, b) => a + b, 0)).toBeCloseTo(50, 10);
    expect(repartirPorcentaje(100, 0)).toEqual([]);
  });
});

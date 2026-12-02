import { armarCuotas } from './cuotas';

describe('cuotas de un cobro programado', () => {
  it('reparte en partes iguales; el redondeo va en la última', () => {
    const c = armarCuotas(1000, 3, '2026-12-10');
    expect(c.map((x) => x.importe)).toEqual([333.33, 333.33, 333.34]);
    expect(c.map((x) => x.vencimiento)).toEqual(['2026-12-10', '2027-01-10', '2027-02-10']);
    expect(c.reduce((s, x) => s + x.importe, 0)).toBeCloseTo(1000, 2);
  });

  it('una sola cuota y fin de mes', () => {
    expect(armarCuotas(500000, 1, '2026-12-02')).toEqual([{ cuota: 1, cuotas: 1, importe: 500000, vencimiento: '2026-12-02' }]);
    expect(armarCuotas(300, 3, '2027-01-31').map((x) => x.vencimiento)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });

  it('valida', () => {
    expect(() => armarCuotas(0, 1, '2026-12-01')).toThrow();
    expect(() => armarCuotas(100, 0, '2026-12-01')).toThrow();
    expect(() => armarCuotas(100, 2, '01/12/2026')).toThrow();
  });
});

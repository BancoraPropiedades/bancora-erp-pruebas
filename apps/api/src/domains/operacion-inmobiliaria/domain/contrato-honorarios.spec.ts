import { HonorarioInvalidoError, resolverHonorario } from './contrato-honorarios';

const base = { cuotas: 1, primerVencimiento: '2027-01-31' };

describe('resolverHonorario', () => {
  it('monto fijo en cuotas: suma exacta y fin de mes', () => {
    const r = resolverHonorario({ ...base, importe: 100, cuotas: 3 });
    expect(r.agenda.map((c) => [c.importe, c.vencimiento])).toEqual([
      [33.33, '2027-01-31'],
      [33.33, '2027-02-28'],
      [33.34, '2027-03-31'],
    ]);
    expect(r.porcentaje).toBeNull();
  });

  it('porcentaje sobre una base, redondeado a centavos', () => {
    expect(resolverHonorario({ ...base, porcentaje: 4.15, base: 14_400_000 }).importe).toBe(597_600);
    expect(resolverHonorario({ ...base, porcentaje: 3, base: 85_000.55 }).importe).toBe(2550.02);
  });

  it('rechaza lo incompleto', () => {
    for (const malo of [{}, { importe: 0 }, { porcentaje: 4 }, { porcentaje: 101, base: 10 }, { importe: 10, cuotas: 40 }, { importe: 0.02, cuotas: 3 }])
      expect(() => resolverHonorario({ ...base, ...malo })).toThrow(HonorarioInvalidoError);
  });
});

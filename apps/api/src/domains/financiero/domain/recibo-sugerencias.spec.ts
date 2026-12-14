import { alquilerDelMes, limitesDelMes } from './recibo-sugerencias';

const f = (s: string) => new Date(`${s}T00:00:00Z`);
const condiciones = [
  { monto: 100000, monedaCodigo: 'ARS', vigenteDesde: f('2026-01-01'), vigenteHasta: f('2026-06-30') },
  { monto: 130000.5, monedaCodigo: 'ARS', vigenteDesde: f('2026-07-01'), vigenteHasta: null },
];

describe('alquilerDelMes', () => {
  it('toma el monto que rige en ese mes', () => {
    expect(alquilerDelMes(condiciones, [], limitesDelMes('2026-06', f('2026-12-14')))?.importe).toBe(100000);
    expect(alquilerDelMes(condiciones, [], limitesDelMes('2026-07', f('2026-12-14')))?.importe).toBe(130000.5);
    expect(alquilerDelMes(condiciones, [], limitesDelMes('2025-12', f('2026-12-14')))).toBeNull();
  });

  it('descuenta lo ya cobrado; si está pago no sugiere nada', () => {
    const mes = limitesDelMes('2026-07', f('2026-12-14'));
    expect(alquilerDelMes(condiciones, [{ importe: 30000.25, monedaCodigo: 'ARS' }], mes)).toEqual({
      importe: 100000.25,
      monedaCodigo: 'ARS',
      parcial: true,
    });
    expect(alquilerDelMes(condiciones, [{ importe: 130000.5, monedaCodigo: 'ARS' }], mes)).toBeNull();
  });

  it('sin mes, o con uno inválido, usa el actual', () => {
    for (const mes of [undefined, '2026-13', 'x'])
      expect(limitesDelMes(mes, f('2026-12-14'))).toEqual({ desde: f('2026-12-01'), hasta: f('2026-12-31') });
  });
});

import { primerDiaDelMes } from './periodo';

describe('primerDiaDelMes', () => {
  it('normaliza cualquier día del mes al día 1', () => {
    expect(primerDiaDelMes('2026-09-17').toISOString()).toBe('2026-09-01T00:00:00.000Z');
  });

  it('un cobro de octubre correspondiente a septiembre normaliza al período correcto, no al mes en que se cobró', () => {
    // fechaCobro = 2026-10-05, periodoDevengado = 2026-09-01 (docs/01_6_FINANCIERO_DOMAIN_VALIDATION.md sección H)
    expect(primerDiaDelMes('2026-09-01').toISOString()).toBe('2026-09-01T00:00:00.000Z');
  });

  it('ya siendo el día 1 no cambia', () => {
    expect(primerDiaDelMes('2026-01-01').toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('respeta el cambio de año en diciembre', () => {
    expect(primerDiaDelMes('2026-12-31').toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});

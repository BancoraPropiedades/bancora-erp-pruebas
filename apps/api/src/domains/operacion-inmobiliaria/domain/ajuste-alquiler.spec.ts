import { calcularAjuste, proximoAjuste, sumarMeses, tieneAumentos, type CondicionParaAjuste } from './ajuste-alquiler';

const base: CondicionParaAjuste = { monto: 500000, vigenteDesde: '2026-03-01', indice: 'icl', frecuenciaMeses: 6, porcentaje: null };

describe('aumentos de alquiler por índice', () => {
  it('suma meses respetando el fin de mes', () => {
    expect(sumarMeses('2026-03-01', 6)).toBe('2026-09-01');
    expect(sumarMeses('2026-08-31', 6)).toBe('2027-02-28');
    expect(sumarMeses('2026-11-15', 3)).toBe('2027-02-15');
    expect(sumarMeses('2026-03-01', -2)).toBe('2026-01-01');
  });

  it('próximo aumento: desde el inicio de la condición vigente; nada si no hay índice/frecuencia o cae después del fin', () => {
    expect(proximoAjuste(base)).toBe('2026-09-01');
    expect(proximoAjuste(base, '2026-08-31')).toBeNull();
    expect(proximoAjuste({ ...base, frecuenciaMeses: null })).toBeNull();
    expect(proximoAjuste({ ...base, indice: 'ninguno' })).toBeNull();
    expect(tieneAumentos({ ...base, indice: 'porcentaje_fijo', porcentaje: null })).toBe(false);
  });

  it('ICL: cociente entre el valor del día del aumento y el del inicio; usa el último día anterior si falta', () => {
    const icl = new Map([
      ['2026-02-27', 20],
      ['2026-08-30', 24],
    ]);
    const r = calcularAjuste(base, '2026-09-01', { icl });
    expect(r).toMatchObject({ ok: true, factor: 1.2, montoNuevo: 600000, variacionPct: 20 });
    if (r.ok) expect(r.detalle).toContain('+20,00 %');
  });

  it('ICL sin valores cercanos: avisa qué falta', () => {
    const r = calcularAjuste(base, '2026-09-01', { icl: new Map([['2026-08-30', 24]]) });
    expect(r).toMatchObject({ ok: false, motivo: expect.stringContaining('2026-03-01') as string });
  });

  it('IPC: acumulado de los últimos N meses publicados antes del aumento', () => {
    const ipc = new Map([
      ['2026-02-01', 100],
      ['2026-08-01', 115],
      ['2026-03-01', 103],
      ['2026-09-01', 118],
    ]);
    const c = { ...base, indice: 'ipc' };
    // Aumento en octubre: último publicado septiembre; 6 meses antes, marzo.
    expect(calcularAjuste(c, '2026-10-01', { ipc })).toMatchObject({ ok: true, montoNuevo: 572815.53 });
    // Aumento en septiembre: último publicado agosto; 6 meses antes, febrero.
    expect(calcularAjuste(c, '2026-09-10', { ipc })).toMatchObject({ ok: true, montoNuevo: 575000, variacionPct: 15 });
  });

  it('IPC sin publicar todavía: avisa', () => {
    const r = calcularAjuste({ ...base, indice: 'ipc' }, '2026-12-01', { ipc: new Map([['2026-02-01', 100]]) });
    expect(r).toMatchObject({ ok: false, motivo: expect.stringContaining('oct 2026') as string });
  });

  it('porcentaje fijo', () => {
    expect(calcularAjuste({ ...base, indice: 'porcentaje_fijo', porcentaje: 12.5 }, '2026-09-01', {})).toMatchObject({
      ok: true,
      montoNuevo: 562500,
      variacionPct: 12.5,
    });
  });
});

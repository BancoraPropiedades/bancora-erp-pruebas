import { ComisionInvalidaError, resolverComision } from './contrato-comision';
import { errorPropietarios } from './propietarios';

describe('comisión del contrato', () => {
  it('tres modos', () => {
    expect(
      resolverComision({ comisionTipo: 'PORCENTAJE', comisionPorcentaje: 8 }, true),
    ).toMatchObject({ comisionTipo: 'PORCENTAJE', comisionPorcentaje: 8 });
    expect(
      resolverComision(
        { comisionTipo: 'FIJA', comisionMonto: 50000, comisionMonedaCodigo: 'ARS' },
        true,
      ),
    ).toMatchObject({
      comisionTipo: 'FIJA',
      comisionMonto: 50000,
      comisionPorcentaje: null,
    });
    expect(
      resolverComision({ comisionTipo: 'NINGUNA', comisionPorcentaje: 8 }, true),
    ).toMatchObject({ comisionTipo: 'NINGUNA', comisionPorcentaje: null });
  });

  it('sin modo: con porcentaje es porcentual; una venta sin nada no lleva; una locación sin nada falta', () => {
    expect(resolverComision({ comisionPorcentaje: 10 }, true).comisionTipo).toBe('PORCENTAJE');
    expect(resolverComision({}, false).comisionTipo).toBe('NINGUNA');
    expect(() => resolverComision({}, true)).toThrow(ComisionInvalidaError);
  });

  it('comisión única: monto, moneda y quién la paga', () => {
    expect(
      resolverComision({ comisionTipo: 'UNICA', comisionMonto: 300000, comisionMonedaCodigo: 'ARS', comisionPagador: 'INQUILINO' }, true),
    ).toMatchObject({ comisionTipo: 'UNICA', comisionMonto: 300000, comisionPagador: 'INQUILINO' });
    expect(() => resolverComision({ comisionTipo: 'UNICA', comisionMonto: 300000, comisionMonedaCodigo: 'ARS' }, true)).toThrow(/quién paga/);
  });

  it('cada modo pide lo suyo', () => {
    expect(() => resolverComision({ comisionTipo: 'PORCENTAJE' }, true)).toThrow(/porcentaje/);
    expect(() =>
      resolverComision({ comisionTipo: 'PORCENTAJE', comisionPorcentaje: 150 }, true),
    ).toThrow();
    expect(() => resolverComision({ comisionTipo: 'FIJA', comisionMonto: 1000 }, true)).toThrow(
      /moneda/,
    );
    expect(() =>
      resolverComision({ comisionTipo: 'FIJA', comisionMonedaCodigo: 'ARS' }, true),
    ).toThrow(/monto/);
  });
});

describe('propietarios de una propiedad', () => {
  const hoy = '2026-12-02';
  it('acepta co-titulares que suman hasta 100 (con redondeo)', () => {
    expect(
      errorPropietarios(
        [
          { contactoId: 'a', porcentaje: 33.33, vigenteDesde: '2020-01-01' },
          { contactoId: 'b', porcentaje: 33.33, vigenteDesde: '2020-01-01' },
          { contactoId: 'c', porcentaje: 33.34, vigenteDesde: '2020-01-01' },
        ],
        hoy,
      ),
    ).toBeNull();
    expect(errorPropietarios([], hoy)).toBeNull();
  });

  it('rechaza más del 100, repetidos, fechas futuras o porcentajes inválidos', () => {
    expect(
      errorPropietarios(
        [
          { contactoId: 'a', porcentaje: 60, vigenteDesde: hoy },
          { contactoId: 'b', porcentaje: 50, vigenteDesde: hoy },
        ],
        hoy,
      ),
    ).toMatch(/110/);
    expect(
      errorPropietarios(
        [
          { contactoId: 'a', porcentaje: 50, vigenteDesde: hoy },
          { contactoId: 'a', porcentaje: 50, vigenteDesde: hoy },
        ],
        hoy,
      ),
    ).toMatch(/dos veces/);
    expect(
      errorPropietarios([{ contactoId: 'a', porcentaje: 100, vigenteDesde: '2027-01-01' }], hoy),
    ).toMatch(/futura/);
    expect(errorPropietarios([{ contactoId: 'a', porcentaje: 0, vigenteDesde: hoy }], hoy)).toMatch(
      /entre 0 y 100/,
    );
  });
});

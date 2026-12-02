import { calcularLiquidacion, convertir, rangoDelMes } from './liquidacion-calculo';

describe('calcularLiquidacion', () => {
  it('comisión fija: una vez por contrato y mes de canon, × titularidad, nunca más que lo cobrado', () => {
    const fija = { clave: 'c1:2026-11', monto: 60000, monedaCodigo: 'ARS' };
    const r = calcularLiquidacion({
      moneda: 'ARS',
      tipoCambio: null,
      porcentajeTitularidad: 50,
      cobranzas: [
        // El canon pagado en dos partes: la fija se cobra una sola vez.
        {
          importe: 300000,
          monedaCodigo: 'ARS',
          comisionPorcentaje: 0,
          comisionFija: fija,
          esCanon: true,
        },
        {
          importe: 200000,
          monedaCodigo: 'ARS',
          comisionPorcentaje: 0,
          comisionFija: fija,
          esCanon: true,
        },
        // Expensas del mismo contrato: no llevan comisión fija.
        {
          importe: 80000,
          monedaCodigo: 'ARS',
          comisionPorcentaje: 0,
          comisionFija: fija,
          esCanon: false,
        },
      ],
      gastos: [],
    });
    expect(r.cobranzas.map((c) => c.comision?.toString())).toEqual(['30000', '0', '0']);
    expect(r.comision.toString()).toBe('30000');

    const tope = calcularLiquidacion({
      moneda: 'ARS',
      tipoCambio: null,
      porcentajeTitularidad: 100,
      cobranzas: [
        {
          importe: 10000,
          monedaCodigo: 'ARS',
          comisionPorcentaje: 0,
          comisionFija: fija,
          esCanon: true,
        },
      ],
      gastos: [],
    });
    expect(tope.comision.toString()).toBe('10000');
  });

  it('comisión fija en otra moneda: sin tipo de cambio no se puede cerrar', () => {
    const r = calcularLiquidacion({
      moneda: 'ARS',
      tipoCambio: null,
      porcentajeTitularidad: 100,
      cobranzas: [
        {
          importe: 500000,
          monedaCodigo: 'ARS',
          comisionPorcentaje: 0,
          comisionFija: { clave: 'c', monto: 50, monedaCodigo: 'USD' },
          esCanon: true,
        },
      ],
      gastos: [],
    });
    expect(r.faltaTipoCambio).toBe(true);
  });

  it('caso base: alquiler cobrado, comisión del contrato y un gasto que pagó Bancora', () => {
    const r = calcularLiquidacion({
      moneda: 'ARS',
      tipoCambio: null,
      porcentajeTitularidad: 100,
      cobranzas: [{ importe: 500000, monedaCodigo: 'ARS', comisionPorcentaje: 10 }],
      gastos: [
        {
          importe: 50000,
          monedaCodigo: 'ARS',
          porcentajeResponsablePropietario: 100,
          pagador: 'BANCORA',
        },
      ],
    });
    expect(r.totalBruto.toString()).toBe('500000');
    expect(r.comision.toString()).toBe('50000');
    expect(r.totalGastos.toString()).toBe('50000');
    expect(r.totalNeto.toString()).toBe('400000');
    expect(r.comisionPorcentajeAplicada?.toString()).toBe('10');
    expect(r.faltaTipoCambio).toBe(false);
  });

  it('co-titularidad: cada titular recibe su porcentaje del bruto, de la comisión y de los gastos', () => {
    const r = calcularLiquidacion({
      moneda: 'ARS',
      tipoCambio: null,
      porcentajeTitularidad: 50,
      cobranzas: [{ importe: 400000, monedaCodigo: 'ARS', comisionPorcentaje: 8 }],
      gastos: [
        {
          importe: 30000,
          monedaCodigo: 'ARS',
          porcentajeResponsablePropietario: 100,
          pagador: 'INQUILINO',
        },
      ],
    });
    expect(r.totalBruto.toString()).toBe('200000');
    expect(r.comision.toString()).toBe('16000');
    expect(r.totalGastos.toString()).toBe('15000');
    expect(r.totalNeto.toString()).toBe('169000');
  });

  it('gastos que no se descuentan: a cargo del inquilino, o pagados por el propio propietario', () => {
    const r = calcularLiquidacion({
      moneda: 'ARS',
      tipoCambio: null,
      porcentajeTitularidad: 100,
      cobranzas: [{ importe: 100000, monedaCodigo: 'ARS', comisionPorcentaje: 0 }],
      gastos: [
        {
          importe: 20000,
          monedaCodigo: 'ARS',
          porcentajeResponsablePropietario: 0,
          pagador: 'BANCORA',
        },
        {
          importe: 15000,
          monedaCodigo: 'ARS',
          porcentajeResponsablePropietario: 100,
          pagador: 'PROPIETARIO',
        },
      ],
    });
    expect(r.gastos.map((g) => g.seDescuenta)).toEqual([false, false]);
    expect(r.totalGastos.toString()).toBe('0');
    expect(r.totalNeto.toString()).toBe('100000');
  });

  it('convierte con el tipo de cambio; sin él marca que falta y no suma esa línea', () => {
    const entrada = {
      moneda: 'USD' as const,
      porcentajeTitularidad: 100,
      cobranzas: [{ importe: 1000, monedaCodigo: 'USD', comisionPorcentaje: 10 }],
      gastos: [
        {
          importe: 120000,
          monedaCodigo: 'ARS',
          porcentajeResponsablePropietario: 100,
          pagador: 'BANCORA' as const,
        },
      ],
    };
    const sinTc = calcularLiquidacion({ ...entrada, tipoCambio: null });
    expect(sinTc.faltaTipoCambio).toBe(true);
    expect(sinTc.gastos[0]!.importeImputado).toBeNull();
    expect(sinTc.totalNeto.toString()).toBe('900');

    const conTc = calcularLiquidacion({ ...entrada, tipoCambio: 1200 });
    expect(conTc.faltaTipoCambio).toBe(false);
    expect(conTc.totalGastos.toString()).toBe('100');
    expect(conTc.totalNeto.toString()).toBe('800');
  });

  it('sin cobranzas el neto queda negativo por los gastos (el propietario le debe a Bancora)', () => {
    const r = calcularLiquidacion({
      moneda: 'ARS',
      tipoCambio: null,
      porcentajeTitularidad: 100,
      cobranzas: [],
      gastos: [
        {
          importe: 8000,
          monedaCodigo: 'ARS',
          porcentajeResponsablePropietario: 100,
          pagador: 'BANCORA',
        },
      ],
    });
    expect(r.totalNeto.toString()).toBe('-8000');
    expect(r.comisionPorcentajeAplicada).toBeNull();
  });
});

describe('convertir y rangoDelMes', () => {
  it('redondea a centavos y no convierte entre la misma moneda', () => {
    expect(convertir(100, 'ARS', 'USD', 3)?.toString()).toBe('33.33');
    expect(convertir(10, 'USD', 'USD', null)?.toString()).toBe('10');
    expect(convertir(10, 'USD', 'ARS', 0)).toBeNull();
  });

  it('da el primer y último día del mes', () => {
    const { desde, hasta } = rangoDelMes(2026, 2);
    expect(desde.toISOString().slice(0, 10)).toBe('2026-02-01');
    expect(hasta.toISOString().slice(0, 10)).toBe('2026-02-28');
  });
});

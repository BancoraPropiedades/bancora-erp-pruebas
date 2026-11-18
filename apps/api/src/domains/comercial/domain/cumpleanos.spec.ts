import { armarSaludo, errorFechaNacimiento, proximoCumpleanos } from './cumpleanos';

const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('cumpleaños', () => {
  it('valida día y mes; el año es opcional', () => {
    expect(errorFechaNacimiento({}, 2026)).toBeNull();
    expect(errorFechaNacimiento({ dia: 15, mes: 3 }, 2026)).toBeNull();
    expect(errorFechaNacimiento({ dia: 15, mes: 3, anio: 1980 }, 2026)).toBeNull();
    expect(errorFechaNacimiento({ dia: 29, mes: 2 }, 2026)).toBeNull();
    expect(errorFechaNacimiento({ dia: 29, mes: 2, anio: 1981 }, 2026)).toMatch(/28 días/);
    expect(errorFechaNacimiento({ dia: 31, mes: 4 }, 2026)).toMatch(/30 días/);
    expect(errorFechaNacimiento({ dia: 10 }, 2026)).toMatch(/día y el mes/);
    expect(errorFechaNacimiento({ anio: 1990 }, 2026)).toMatch(/día y el mes/);
    expect(errorFechaNacimiento({ dia: 1, mes: 13 }, 2026)).toMatch(/mes/);
    expect(errorFechaNacimiento({ dia: 1, mes: 1, anio: 2030 }, 2026)).toMatch(/año/);
  });

  it('próximo cumpleaños: hoy, más adelante y el año que viene', () => {
    expect(proximoCumpleanos({ dia: 18, mes: 11, anio: 1990 }, dia('2026-11-18'))).toMatchObject({
      enDias: 0,
      cumple: 36,
    });
    expect(proximoCumpleanos({ dia: 20, mes: 11, anio: null }, dia('2026-11-18'))).toMatchObject({
      enDias: 2,
      cumple: null,
    });
    const pasado = proximoCumpleanos({ dia: 1, mes: 1, anio: 2000 }, dia('2026-11-18'));
    expect(pasado.fecha.toISOString().slice(0, 10)).toBe('2027-01-01');
    expect(pasado.cumple).toBe(27);
  });

  it('el 29 de febrero se festeja el 28 en los años no bisiestos', () => {
    expect(
      proximoCumpleanos({ dia: 29, mes: 2, anio: null }, dia('2027-02-27'))
        .fecha.toISOString()
        .slice(0, 10),
    ).toBe('2027-02-28');
    expect(
      proximoCumpleanos({ dia: 29, mes: 2, anio: null }, dia('2028-02-27'))
        .fecha.toISOString()
        .slice(0, 10),
    ).toBe('2028-02-29');
  });

  it('el saludo lleva el primer nombre', () => {
    expect(armarSaludo('¡Feliz cumple, {nombre}!', '  María Fernanda Suárez')).toBe(
      '¡Feliz cumple, María!',
    );
    expect(armarSaludo('Hola {NOMBRE}', 'Juan')).toBe('Hola Juan');
  });
});

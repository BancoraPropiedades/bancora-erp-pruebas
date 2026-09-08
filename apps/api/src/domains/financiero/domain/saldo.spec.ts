import { Prisma } from '@prisma/client';
import { combinarSaldo } from './saldo';

describe('combinarSaldo', () => {
  it('devuelve 0 cuando no hay Movimientos en ningún sentido', () => {
    expect(combinarSaldo(null, null).toString()).toBe('0');
  });

  it('suma lo que entró (destino) cuando no hay egresos', () => {
    expect(combinarSaldo(new Prisma.Decimal('100000'), null).toString()).toBe('100000');
  });

  it('resta lo que salió (origen) cuando no hay ingresos', () => {
    expect(combinarSaldo(null, new Prisma.Decimal('30000')).toString()).toBe('-30000');
  });

  it('combina ambos sentidos', () => {
    expect(combinarSaldo(new Prisma.Decimal('100000'), new Prisma.Decimal('30000')).toString()).toBe('70000');
  });

  it('no pierde precisión decimal (a diferencia de un cálculo con `number`)', () => {
    // 0.1 + 0.2 !== 0.3 en punto flotante — Decimal debe dar el resultado exacto.
    const saldo = combinarSaldo(new Prisma.Decimal('0.30'), new Prisma.Decimal('0.10'));
    expect(saldo.toString()).toBe('0.2');
  });

  it('no excluye Movimientos "corregidos" de la suma — una corrección es un Movimiento adicional, no un reemplazo (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección G)', () => {
    // Un egreso de 30000 corregido por un ingreso de 5000 (reintegro) deja
    // el efecto neto en -25000 — ambos suman a la agregación, ninguno se excluye.
    const saldo = combinarSaldo(new Prisma.Decimal('5000'), new Prisma.Decimal('30000'));
    expect(saldo.toString()).toBe('-25000');
  });
});

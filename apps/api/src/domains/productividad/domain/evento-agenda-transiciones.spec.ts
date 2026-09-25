import { EstadoEventoAgenda } from '@prisma/client';
import {
  esEstadoCerrado,
  esEstadoVigente,
  TransicionEventoAgendaInvalidaError,
  validarTransicionEventoAgenda,
} from './evento-agenda-transiciones';

const { CONFIRMADO, TENTATIVO, CANCELADO, REALIZADO, NO_REALIZADO, REPROGRAMADO } = EstadoEventoAgenda;

describe('validarTransicionEventoAgenda', () => {
  it.each([
    [CONFIRMADO, TENTATIVO],
    [TENTATIVO, CONFIRMADO],
    [CONFIRMADO, CANCELADO],
    [TENTATIVO, CANCELADO],
    [CONFIRMADO, REALIZADO],
    [CONFIRMADO, NO_REALIZADO],
    [TENTATIVO, REALIZADO],
    [TENTATIVO, NO_REALIZADO],
    [CONFIRMADO, REPROGRAMADO],
    [TENTATIVO, REPROGRAMADO],
  ])('permite %s -> %s', (desde, hacia) => {
    expect(() => validarTransicionEventoAgenda(desde, hacia)).not.toThrow();
  });

  it.each([CANCELADO, REALIZADO, NO_REALIZADO, REPROGRAMADO])('no permite reabrir un evento %s', (desde) => {
    expect(() => validarTransicionEventoAgenda(desde, CONFIRMADO)).toThrow(TransicionEventoAgendaInvalidaError);
    expect(() => validarTransicionEventoAgenda(desde, TENTATIVO)).toThrow(TransicionEventoAgendaInvalidaError);
  });

  it('no permite cambiar el resultado de un evento ya resuelto', () => {
    expect(() => validarTransicionEventoAgenda(REALIZADO, NO_REALIZADO)).toThrow(TransicionEventoAgendaInvalidaError);
    expect(() => validarTransicionEventoAgenda(CANCELADO, REALIZADO)).toThrow(TransicionEventoAgendaInvalidaError);
  });

  it('no lanza si el estado destino es igual al actual', () => {
    expect(() => validarTransicionEventoAgenda(CONFIRMADO, CONFIRMADO)).not.toThrow();
  });
});

describe('esEstadoVigente / esEstadoCerrado', () => {
  it('CONFIRMADO y TENTATIVO están vigentes (los mismos que Google muestra)', () => {
    expect(esEstadoVigente(CONFIRMADO)).toBe(true);
    expect(esEstadoVigente(TENTATIVO)).toBe(true);
    expect(esEstadoCerrado(CONFIRMADO)).toBe(false);
  });

  it('CANCELADO, REALIZADO, NO_REALIZADO y REPROGRAMADO están cerrados', () => {
    for (const estado of [CANCELADO, REALIZADO, NO_REALIZADO, REPROGRAMADO]) {
      expect(esEstadoCerrado(estado)).toBe(true);
    }
  });
});

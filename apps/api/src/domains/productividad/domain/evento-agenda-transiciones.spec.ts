import { EstadoEventoAgenda } from '@prisma/client';
import {
  esEstadoCerrado,
  TransicionEventoAgendaInvalidaError,
  validarTransicionEventoAgenda,
} from './evento-agenda-transiciones';

describe('validarTransicionEventoAgenda', () => {
  it('permite PLANIFICADO -> REALIZADO', () => {
    expect(() =>
      validarTransicionEventoAgenda(EstadoEventoAgenda.PLANIFICADO, EstadoEventoAgenda.REALIZADO),
    ).not.toThrow();
  });

  it('permite PLANIFICADO -> NO_REALIZADO', () => {
    expect(() =>
      validarTransicionEventoAgenda(EstadoEventoAgenda.PLANIFICADO, EstadoEventoAgenda.NO_REALIZADO),
    ).not.toThrow();
  });

  it('permite PLANIFICADO -> REPROGRAMADO', () => {
    expect(() =>
      validarTransicionEventoAgenda(EstadoEventoAgenda.PLANIFICADO, EstadoEventoAgenda.REPROGRAMADO),
    ).not.toThrow();
  });

  it('no permite salir de REALIZADO', () => {
    expect(() =>
      validarTransicionEventoAgenda(EstadoEventoAgenda.REALIZADO, EstadoEventoAgenda.PLANIFICADO),
    ).toThrow(TransicionEventoAgendaInvalidaError);
  });

  it('no permite salir de NO_REALIZADO', () => {
    expect(() =>
      validarTransicionEventoAgenda(EstadoEventoAgenda.NO_REALIZADO, EstadoEventoAgenda.PLANIFICADO),
    ).toThrow(TransicionEventoAgendaInvalidaError);
  });

  it('no permite salir de REPROGRAMADO', () => {
    expect(() =>
      validarTransicionEventoAgenda(EstadoEventoAgenda.REPROGRAMADO, EstadoEventoAgenda.PLANIFICADO),
    ).toThrow(TransicionEventoAgendaInvalidaError);
  });

  it('no lanza si el estado destino es igual al actual', () => {
    expect(() =>
      validarTransicionEventoAgenda(EstadoEventoAgenda.PLANIFICADO, EstadoEventoAgenda.PLANIFICADO),
    ).not.toThrow();
  });
});

describe('esEstadoCerrado', () => {
  it('REALIZADO, NO_REALIZADO y REPROGRAMADO están cerrados', () => {
    expect(esEstadoCerrado(EstadoEventoAgenda.REALIZADO)).toBe(true);
    expect(esEstadoCerrado(EstadoEventoAgenda.NO_REALIZADO)).toBe(true);
    expect(esEstadoCerrado(EstadoEventoAgenda.REPROGRAMADO)).toBe(true);
  });

  it('PLANIFICADO no está cerrado', () => {
    expect(esEstadoCerrado(EstadoEventoAgenda.PLANIFICADO)).toBe(false);
  });
});

import { EstadoTarea } from '@prisma/client';
import {
  esEstadoCerrado,
  TransicionTareaInvalidaError,
  validarTransicionTarea,
} from './tarea-transiciones';

describe('validarTransicionTarea', () => {
  it('permite PENDIENTE -> EN_PROGRESO', () => {
    expect(() =>
      validarTransicionTarea(EstadoTarea.PENDIENTE, EstadoTarea.EN_PROGRESO),
    ).not.toThrow();
  });

  it('permite PENDIENTE -> CANCELADA', () => {
    expect(() =>
      validarTransicionTarea(EstadoTarea.PENDIENTE, EstadoTarea.CANCELADA),
    ).not.toThrow();
  });

  it('permite EN_PROGRESO -> COMPLETADA', () => {
    expect(() =>
      validarTransicionTarea(EstadoTarea.EN_PROGRESO, EstadoTarea.COMPLETADA),
    ).not.toThrow();
  });

  it('permite EN_PROGRESO -> PENDIENTE (volver atrás)', () => {
    expect(() =>
      validarTransicionTarea(EstadoTarea.EN_PROGRESO, EstadoTarea.PENDIENTE),
    ).not.toThrow();
  });

  it('permite PENDIENTE -> COMPLETADA directo (tarea simple, sin pasar por EN_PROGRESO)', () => {
    expect(() =>
      validarTransicionTarea(EstadoTarea.PENDIENTE, EstadoTarea.COMPLETADA),
    ).not.toThrow();
  });

  it('no permite salir de COMPLETADA', () => {
    expect(() => validarTransicionTarea(EstadoTarea.COMPLETADA, EstadoTarea.PENDIENTE)).toThrow(
      TransicionTareaInvalidaError,
    );
  });

  it('no permite salir de CANCELADA', () => {
    expect(() => validarTransicionTarea(EstadoTarea.CANCELADA, EstadoTarea.EN_PROGRESO)).toThrow(
      TransicionTareaInvalidaError,
    );
  });

  it('no lanza si el estado destino es igual al actual', () => {
    expect(() =>
      validarTransicionTarea(EstadoTarea.EN_PROGRESO, EstadoTarea.EN_PROGRESO),
    ).not.toThrow();
  });
});

describe('esEstadoCerrado', () => {
  it('COMPLETADA y CANCELADA están cerradas', () => {
    expect(esEstadoCerrado(EstadoTarea.COMPLETADA)).toBe(true);
    expect(esEstadoCerrado(EstadoTarea.CANCELADA)).toBe(true);
  });

  it('PENDIENTE y EN_PROGRESO no están cerradas', () => {
    expect(esEstadoCerrado(EstadoTarea.PENDIENTE)).toBe(false);
    expect(esEstadoCerrado(EstadoTarea.EN_PROGRESO)).toBe(false);
  });
});

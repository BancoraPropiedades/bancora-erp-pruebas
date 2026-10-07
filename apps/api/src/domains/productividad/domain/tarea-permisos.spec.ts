import { EstadoTarea } from '@prisma/client';
import {
  PermisoTareaDenegadoError,
  validarPermisoCambioEstadoTarea,
  validarPermisoEtiquetarTarea,
} from './tarea-permisos';

describe('validarPermisoCambioEstadoTarea', () => {
  it('el administrador puede cualquier cambio, aunque no sea el asignado', () => {
    expect(() =>
      validarPermisoCambioEstadoTarea({
        roles: ['administrador'],
        esAsignado: false,
        hacia: EstadoTarea.CANCELADA,
      }),
    ).not.toThrow();
  });

  it('el agente asignado puede iniciar y completar', () => {
    for (const hacia of [EstadoTarea.EN_PROGRESO, EstadoTarea.COMPLETADA, EstadoTarea.PENDIENTE]) {
      expect(() =>
        validarPermisoCambioEstadoTarea({ roles: ['agente'], esAsignado: true, hacia }),
      ).not.toThrow();
    }
  });

  it('el agente asignado no puede cancelar', () => {
    expect(() =>
      validarPermisoCambioEstadoTarea({
        roles: ['agente'],
        esAsignado: true,
        hacia: EstadoTarea.CANCELADA,
      }),
    ).toThrow(PermisoTareaDenegadoError);
  });

  it('un agente no puede tocar Tareas ajenas', () => {
    expect(() =>
      validarPermisoCambioEstadoTarea({
        roles: ['agente'],
        esAsignado: false,
        hacia: EstadoTarea.COMPLETADA,
      }),
    ).toThrow(PermisoTareaDenegadoError);
  });

  it('administración contable sigue la misma regla que un agente', () => {
    expect(() =>
      validarPermisoCambioEstadoTarea({
        roles: ['administracion_contable'],
        esAsignado: false,
        hacia: EstadoTarea.COMPLETADA,
      }),
    ).toThrow(PermisoTareaDenegadoError);
  });
});

describe('validarPermisoEtiquetarTarea', () => {
  it('el administrador etiqueta cualquier Tarea', () => {
    expect(() => validarPermisoEtiquetarTarea({ roles: ['administrador'], esAsignado: false })).not.toThrow();
  });

  it('un agente etiqueta las suyas, no las ajenas', () => {
    expect(() => validarPermisoEtiquetarTarea({ roles: ['agente'], esAsignado: true })).not.toThrow();
    expect(() => validarPermisoEtiquetarTarea({ roles: ['agente'], esAsignado: false })).toThrow(PermisoTareaDenegadoError);
  });
});

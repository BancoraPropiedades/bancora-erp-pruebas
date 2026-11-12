import { EstadoTarea } from '@prisma/client';
import {
  esTareaPropia,
  PermisoTareaDenegadoError,
  validarPermisoCambioEstadoTarea,
  validarPermisoCrearTarea,
  validarPermisoEditarTarea,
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

  it('el agente cancela una Tarea propia (la creó para sí), no una que le asignaron', () => {
    expect(() =>
      validarPermisoCambioEstadoTarea({ roles: ['agente'], esAsignado: true, esPropia: true, hacia: EstadoTarea.CANCELADA }),
    ).not.toThrow();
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

describe('Tareas propias (2026-11-12)', () => {
  const agente = { id: 'a', roles: ['agente'] };
  const admin = { id: 'x', roles: ['administrador'] };

  it('propia = la creó y está asignada al mismo usuario', () => {
    expect(esTareaPropia({ createdBy: 'a', asignadoAId: 'a' }, 'a')).toBe(true);
    expect(esTareaPropia({ createdBy: 'x', asignadoAId: 'a' }, 'a')).toBe(false);
  });

  it('cualquiera crea Tareas para sí; solo el administrador para otros', () => {
    expect(() => validarPermisoCrearTarea(agente, 'a')).not.toThrow();
    expect(() => validarPermisoCrearTarea(agente, 'b')).toThrow(PermisoTareaDenegadoError);
    expect(() => validarPermisoCrearTarea(admin, 'b')).not.toThrow();
  });

  it('el agente edita sus propias Tareas sin pasárselas a otro, y no las que le asignaron', () => {
    expect(() => validarPermisoEditarTarea(agente, { createdBy: 'a', asignadoAId: 'a' }, undefined)).not.toThrow();
    expect(() => validarPermisoEditarTarea(agente, { createdBy: 'a', asignadoAId: 'a' }, 'b')).toThrow(PermisoTareaDenegadoError);
    expect(() => validarPermisoEditarTarea(agente, { createdBy: 'x', asignadoAId: 'a' }, undefined)).toThrow(PermisoTareaDenegadoError);
    expect(() => validarPermisoEditarTarea(admin, { createdBy: 'a', asignadoAId: 'a' }, 'b')).not.toThrow();
  });
});

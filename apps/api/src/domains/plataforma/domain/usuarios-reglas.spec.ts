import { generarPasswordTemporal, ReglaUsuarioError, validarCambioDeAcceso } from './usuarios-reglas';

const base = {
  actorId: 'admin-1',
  objetivoId: 'otro',
  rolActual: 'agente',
  rolNuevo: 'agente',
  desactivar: false,
  administradoresActivos: 2,
};

describe('validarCambioDeAcceso', () => {
  it('permite cambios que no quitan acceso de administrador', () => {
    expect(() => validarCambioDeAcceso({ ...base, rolNuevo: 'administrador' })).not.toThrow();
    expect(() => validarCambioDeAcceso({ ...base, actorId: 'otro' })).not.toThrow();
  });

  it('permite desactivar a otro agente', () => {
    expect(() => validarCambioDeAcceso({ ...base, desactivar: true })).not.toThrow();
  });

  it('nadie se desactiva a sí mismo', () => {
    expect(() => validarCambioDeAcceso({ ...base, objetivoId: 'admin-1', rolActual: 'administrador', rolNuevo: 'administrador', desactivar: true })).toThrow(
      'No podés desactivar tu propio usuario.',
    );
  });

  it('un administrador no se quita a sí mismo el rol', () => {
    expect(() => validarCambioDeAcceso({ ...base, objetivoId: 'admin-1', rolActual: 'administrador', rolNuevo: 'agente' })).toThrow(
      ReglaUsuarioError,
    );
  });

  it('siempre queda al menos un administrador activo', () => {
    const ultimo = { ...base, rolActual: 'administrador', administradoresActivos: 1 };
    expect(() => validarCambioDeAcceso({ ...ultimo, rolNuevo: 'agente' })).toThrow('Tiene que quedar al menos un administrador activo.');
    expect(() => validarCambioDeAcceso({ ...ultimo, rolNuevo: 'administrador', desactivar: true })).toThrow(ReglaUsuarioError);
    expect(() => validarCambioDeAcceso({ ...ultimo, administradoresActivos: 2, rolNuevo: 'agente' })).not.toThrow();
  });
});

describe('generarPasswordTemporal', () => {
  it('genera 12 caracteres legibles en tres bloques, distintos cada vez', () => {
    const a = generarPasswordTemporal();
    expect(a).toMatch(/^[A-HJ-NP-Za-km-z2-9]{4}-[A-HJ-NP-Za-km-z2-9]{4}-[A-HJ-NP-Za-km-z2-9]{4}$/);
    expect(a.length).toBeGreaterThanOrEqual(10);
    expect(generarPasswordTemporal()).not.toBe(a);
  });
});

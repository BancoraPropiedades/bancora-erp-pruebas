import {
  AccionDiferenciaInvalidaError,
  claveEstado,
  claveNoPublicada,
  claveNueva,
  clavePrecio,
  leerClave,
  quitarDiferencias,
  validarAccion,
} from './diferencias-web';

const ID = '3f0c2b7e-6a4d-4c8e-9a51-2d7b1e0f9c33';

describe('diferencias con la web', () => {
  it('cada clave se lee de vuelta', () => {
    expect(leerClave(claveNueva(123))).toEqual({ tipo: 'nueva', feedId: 123 });
    expect(leerClave(claveNoPublicada(ID))).toEqual({ tipo: 'no_publicada', propiedadId: ID });
    expect(leerClave(claveEstado(ID, 'VENDIDA'))).toEqual({ tipo: 'estado', propiedadId: ID, estado: 'VENDIDA' });
    expect(leerClave(clavePrecio(ID, 'venta', 'USD', 230000))).toEqual({
      tipo: 'precio',
      propiedadId: ID,
      operacionCodigo: 'venta',
      monedaCodigo: 'USD',
      precio: 230000,
    });
    expect(leerClave(clavePrecio(ID, 'alquiler', 'ARS', 850000.5))).toMatchObject({ precio: 850000.5 });
  });

  it('una clave rara no se acepta', () => {
    for (const rara of ['', 'nueva:abc', 'precio:no-es-uuid:venta:USD 1', `precio:${ID}:venta:usd 1`, `otra:${ID}`, `no_publicada:${ID}:x`]) {
      expect(leerClave(rara)).toBeNull();
    }
  });

  it('cada diferencia acepta solo sus acciones', () => {
    expect(() => validarAccion({ tipo: 'nueva', feedId: 1 }, 'actualizar_precio')).toThrow(AccionDiferenciaInvalidaError);
    expect(validarAccion({ tipo: 'nueva', feedId: 1 }, 'importar')).toBeNull();
    expect(() => validarAccion({ tipo: 'precio', propiedadId: ID, operacionCodigo: 'venta', monedaCodigo: 'USD', precio: 1 }, 'archivar')).toThrow();
  });

  it('el estado: lo elige el administrador si la web ya no la publica; si sigue publicada, vuelve a disponible', () => {
    expect(validarAccion({ tipo: 'no_publicada', propiedadId: ID }, 'cambiar_estado', 'ALQUILADA')).toBe('ALQUILADA');
    expect(() => validarAccion({ tipo: 'no_publicada', propiedadId: ID }, 'cambiar_estado')).toThrow('Elegí el nuevo estado');
    expect(() => validarAccion({ tipo: 'no_publicada', propiedadId: ID }, 'cambiar_estado', 'DISPONIBLE')).toThrow();
    expect(validarAccion({ tipo: 'estado', propiedadId: ID, estado: 'VENDIDA' }, 'cambiar_estado', 'RETIRADA')).toBe('DISPONIBLE');
  });

  it('saca las resueltas o ignoradas y cuenta lo que queda', () => {
    const diag = {
      revisadoEn: 'x',
      nuevas: [{ clave: 'a' }, { clave: 'b' }],
      yaNoPublicadas: [{ clave: 'c' }],
      preciosDistintos: [{ clave: 'd' }],
      estadoARevisar: [],
    };
    const { diagnostico, pendientes } = quitarDiferencias(diag, new Set(['a', 'd']));
    expect(pendientes).toBe(2);
    expect(diagnostico.nuevas).toEqual([{ clave: 'b' }]);
    expect(diagnostico.preciosDistintos).toEqual([]);
    expect(diagnostico.revisadoEn).toBe('x');
  });
});

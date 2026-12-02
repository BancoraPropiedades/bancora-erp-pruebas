import { formatearCuit, identidadPrincipal, normalizarCuit, normalizarDni } from './documentos';

describe('DNI y CUIT', () => {
  it('DNI: 7 u 8 dígitos, con o sin puntos', () => {
    expect(normalizarDni('30.123.456')).toBe('30123456');
    expect(normalizarDni('5123456')).toBe('5123456');
    expect(normalizarDni('123')).toBeNull();
    expect(normalizarDni('301234567')).toBeNull();
  });

  it('CUIT: 11 dígitos con dígito verificador', () => {
    expect(normalizarCuit('20-12345678-6')).toBe('20123456786');
    expect(normalizarCuit('30-71234567-1')).toBe('30712345671');
    expect(normalizarCuit('30-71234567-2')).toBeNull();
    expect(normalizarCuit('20123456780')).toBeNull();
    expect(normalizarCuit('99123456786')).toBeNull();
    expect(normalizarCuit('2012345678')).toBeNull();
    expect(formatearCuit('20123456786')).toBe('20-12345678-6');
  });

  it('la identificación principal: DNI para personas, CUIT para empresas o si es lo único', () => {
    expect(identidadPrincipal({ dni: '30123456', cuit: '20301234561', esEmpresa: false })).toEqual({
      tipoDocumentoCodigo: 'DNI',
      numeroDocumento: '30123456',
    });
    expect(identidadPrincipal({ dni: null, cuit: '20301234561', esEmpresa: false })).toEqual({
      tipoDocumentoCodigo: 'CUIT',
      numeroDocumento: '20301234561',
    });
    expect(identidadPrincipal({ dni: '30123456', cuit: '30712345671', esEmpresa: true })).toEqual({
      tipoDocumentoCodigo: 'CUIT',
      numeroDocumento: '30712345671',
    });
    expect(identidadPrincipal({ dni: null, cuit: null, esEmpresa: false })).toBeNull();
  });
});

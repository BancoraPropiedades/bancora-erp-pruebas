import { codigoDeEtiqueta } from './etiquetas';

describe('etiquetas de contacto', () => {
  it('el código no depende de mayúsculas, acentos ni espacios', () => {
    expect(codigoDeEtiqueta('Inversor')).toBe('inversor');
    expect(codigoDeEtiqueta('  Dueño de local ')).toBe('dueno_de_local');
    expect(codigoDeEtiqueta('VIP / Referido')).toBe('vip_referido');
    expect(codigoDeEtiqueta('¡¡!!')).toBe('');
  });
});

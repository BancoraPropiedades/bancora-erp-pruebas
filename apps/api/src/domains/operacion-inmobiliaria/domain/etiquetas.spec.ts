import { claveTexto, codigoCaracteristicaLibre, limpiarEtiquetas } from './etiquetas';

describe('etiquetas y características libres', () => {
  it('saca vacías y repetidas (sin distinguir acentos, mayúsculas ni espacios)', () => {
    expect(limpiarEtiquetas([' mono  ana ', 'Mono Ana', '', '24 de septiembre', 'Ñire', 'nire'])).toEqual([
      'mono ana',
      '24 de septiembre',
      'Ñire',
    ]);
  });
  it('claveTexto compara sin acentos', () => expect(claveTexto('Jardín  de Invierno')).toBe('jardin de invierno'));
  it('código de una característica nueva', () => {
    expect(codigoCaracteristicaLibre('Pileta climatizada (cubierta)')).toBe('libre_pileta_climatizada_cubierta');
    expect(codigoCaracteristicaLibre('★ !')).toBeNull();
  });
});

import { firmarState, verificarState } from './google-calendar-state';

const SECRETO = 'clave-de-prueba-para-tests-32chars';

describe('firmarState / verificarState', () => {
  it('un state recién firmado verifica válido', () => {
    const state = firmarState(SECRETO);
    expect(verificarState(SECRETO, state)).toBe(true);
  });

  it('genera valores distintos en cada llamada', () => {
    expect(firmarState(SECRETO)).not.toBe(firmarState(SECRETO));
  });

  it('rechaza un state vacío o ausente', () => {
    expect(verificarState(SECRETO, '')).toBe(false);
    expect(verificarState(SECRETO, undefined)).toBe(false);
    expect(verificarState(SECRETO, null)).toBe(false);
  });

  it('rechaza un state con formato inválido', () => {
    expect(verificarState(SECRETO, 'no-tiene-el-formato-esperado')).toBe(false);
  });

  it('rechaza un state manipulado', () => {
    const state = firmarState(SECRETO);
    const [nonce, vencimiento] = state.split('.');
    const manipulado = `${nonce}.${vencimiento}.firma-falsa`;
    expect(verificarState(SECRETO, manipulado)).toBe(false);
  });

  it('rechaza un state firmado con otra clave', () => {
    const state = firmarState('otra-clave-distinta-de-32-chars');
    expect(verificarState(SECRETO, state)).toBe(false);
  });

  it('rechaza un state vencido', () => {
    const ahoraOriginal = Date.now;
    try {
      Date.now = () => ahoraOriginal() - 20 * 60 * 1000; // "firmado" hace 20 minutos
      const state = firmarState(SECRETO);
      Date.now = ahoraOriginal;
      expect(verificarState(SECRETO, state)).toBe(false);
    } finally {
      Date.now = ahoraOriginal;
    }
  });
});

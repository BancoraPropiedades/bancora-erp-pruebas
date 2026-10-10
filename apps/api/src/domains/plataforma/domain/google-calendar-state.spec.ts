import { firmarState, nonceCoincide, verificarState } from './google-calendar-state';

const SECRETO = 'clave-de-prueba-para-tests-32chars';
const USUARIO = '7614a934-c269-439d-9341-b9b8c9932409';

describe('firmarState / verificarState', () => {
  it('un state recién firmado verifica válido y devuelve quién lo inició', () => {
    const { state, nonce } = firmarState(SECRETO, USUARIO);
    expect(verificarState(SECRETO, state)).toEqual({ usuarioId: USUARIO, nonce });
  });

  it('genera valores distintos en cada llamada', () => {
    expect(firmarState(SECRETO, USUARIO).state).not.toBe(firmarState(SECRETO, USUARIO).state);
  });

  it('rechaza un state vacío o ausente', () => {
    expect(verificarState(SECRETO, '')).toBeNull();
    expect(verificarState(SECRETO, undefined)).toBeNull();
    expect(verificarState(SECRETO, null)).toBeNull();
  });

  it('rechaza un state con formato inválido', () => {
    expect(verificarState(SECRETO, 'no-tiene-el-formato-esperado')).toBeNull();
  });

  it('rechaza un state manipulado (firma falsa o usuario cambiado)', () => {
    const { state } = firmarState(SECRETO, USUARIO);
    const [usuario, nonce, vencimiento, firma] = state.split('.');
    expect(verificarState(SECRETO, `${usuario}.${nonce}.${vencimiento}.firma-falsa`)).toBeNull();
    expect(verificarState(SECRETO, `otro-usuario.${nonce}.${vencimiento}.${firma}`)).toBeNull();
  });

  it('rechaza un state firmado con otra clave', () => {
    const { state } = firmarState('otra-clave-distinta-de-32-chars', USUARIO);
    expect(verificarState(SECRETO, state)).toBeNull();
  });

  it('rechaza un state vencido', () => {
    const ahoraOriginal = Date.now;
    try {
      Date.now = () => ahoraOriginal() - 20 * 60 * 1000; // "firmado" hace 20 minutos
      const { state } = firmarState(SECRETO, USUARIO);
      Date.now = ahoraOriginal;
      expect(verificarState(SECRETO, state)).toBeNull();
    } finally {
      Date.now = ahoraOriginal;
    }
  });
});

describe('nonceCoincide', () => {
  it('exige la cookie del navegador que inició el flujo', () => {
    const { nonce } = firmarState(SECRETO, USUARIO);
    expect(nonceCoincide(nonce, nonce)).toBe(true);
    expect(nonceCoincide(nonce, undefined)).toBe(false);
    expect(nonceCoincide(nonce, firmarState(SECRETO, USUARIO).nonce)).toBe(false);
  });
});

import { accessTokenCookieOptions, parseDurationMs, refreshTokenCookieOptions } from './cookies.const';

describe('cookies.const', () => {
  const envOriginal = { ...process.env };

  afterEach(() => {
    process.env = { ...envOriginal };
  });

  describe('accessTokenCookieOptions / refreshTokenCookieOptions', () => {
    it('en desarrollo: secure=false, sameSite="lax" por defecto', () => {
      delete process.env.NODE_ENV;
      delete process.env.COOKIE_SAME_SITE;
      const opciones = accessTokenCookieOptions(1000);
      expect(opciones.secure).toBe(false);
      expect(opciones.sameSite).toBe('lax');
      expect(opciones.httpOnly).toBe(true);
      expect(opciones.path).toBe('/');
    });

    it('en producción: secure=true, sameSite sigue "lax" salvo que se override', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.COOKIE_SAME_SITE;
      const opciones = refreshTokenCookieOptions(1000);
      expect(opciones.secure).toBe(true);
      expect(opciones.sameSite).toBe('lax');
    });

    it('COOKIE_SAME_SITE="none" fuerza secure=true aunque NODE_ENV no sea "production" (una cookie None sin Secure es inválida)', () => {
      delete process.env.NODE_ENV;
      process.env.COOKIE_SAME_SITE = 'none';
      const opciones = accessTokenCookieOptions(1000);
      expect(opciones.sameSite).toBe('none');
      expect(opciones.secure).toBe(true);
    });

    it('access y refresh usan exactamente las mismas opciones base (solo difiere maxAge) — necesario para que el logout limpie la cookie correcta', () => {
      process.env.NODE_ENV = 'production';
      const access = accessTokenCookieOptions(111);
      const refresh = refreshTokenCookieOptions(222);
      expect({ ...access, maxAge: undefined }).toEqual({ ...refresh, maxAge: undefined });
    });
  });

  describe('parseDurationMs', () => {
    it.each([
      ['15m', 900_000],
      ['7d', 604_800_000],
      ['1h', 3_600_000],
      ['30s', 30_000],
      ['500ms', 500],
    ])('parsea "%s" a %i ms', (entrada, esperado) => {
      expect(parseDurationMs(entrada)).toBe(esperado);
    });

    it('rechaza un formato inválido', () => {
      expect(() => parseDurationMs('quince minutos')).toThrow(/Formato de duración inválido/);
    });
  });
});

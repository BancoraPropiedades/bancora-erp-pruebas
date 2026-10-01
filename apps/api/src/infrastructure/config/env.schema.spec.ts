import { validateEnv } from './env.schema';

const CAMPOS_REQUERIDOS = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  STORAGE_ACCESS_KEY: 'access',
  STORAGE_SECRET_KEY: 'secret',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  GEMINI_API_KEY: 'gemini-test-key',
  ANTHROPIC_API_KEY: 'anthropic-test-key',
  GOOGLE_CALENDAR_CLIENT_ID: 'google-client-id-test',
  GOOGLE_CALENDAR_CLIENT_SECRET: 'google-client-secret-test',
  TOKEN_ENCRYPTION_KEY: 'c'.repeat(32),
};

describe('validateEnv', () => {
  it('rechaza si falta una variable requerida', () => {
    expect(() => validateEnv({})).toThrow(/Variables de entorno inválidas/);
  });

  it('CORS_ORIGIN: un solo origen se parsea como lista de un elemento', () => {
    const env = validateEnv({ ...CAMPOS_REQUERIDOS, CORS_ORIGIN: 'http://localhost:3000' });
    expect(env.CORS_ORIGIN).toEqual(['http://localhost:3000']);
  });

  it('CORS_ORIGIN: soporta una lista separada por comas, recortando espacios', () => {
    const env = validateEnv({
      ...CAMPOS_REQUERIDOS,
      CORS_ORIGIN: 'https://app.bancorapropiedades.com, https://bancora-web-git-preview.vercel.app',
    });
    expect(env.CORS_ORIGIN).toEqual(['https://app.bancorapropiedades.com', 'https://bancora-web-git-preview.vercel.app']);
  });

  it('CORS_ORIGIN: usa http://localhost:3000 por defecto si no se especifica', () => {
    const env = validateEnv({ ...CAMPOS_REQUERIDOS });
    expect(env.CORS_ORIGIN).toEqual(['http://localhost:3000']);
  });

  it('COOKIE_SAME_SITE: default es "lax"', () => {
    const env = validateEnv({ ...CAMPOS_REQUERIDOS });
    expect(env.COOKIE_SAME_SITE).toBe('lax');
  });

  it('COOKIE_SAME_SITE: acepta "none" explícito (dominios cross-site en producción)', () => {
    const env = validateEnv({ ...CAMPOS_REQUERIDOS, COOKIE_SAME_SITE: 'none' });
    expect(env.COOKIE_SAME_SITE).toBe('none');
  });

  it('COOKIE_SAME_SITE: rechaza un valor fuera del enum', () => {
    expect(() => validateEnv({ ...CAMPOS_REQUERIDOS, COOKIE_SAME_SITE: 'banana' })).toThrow(/Variables de entorno inválidas/);
  });

  it('STORAGE_USE_SSL: "false" es falso (antes z.coerce.boolean lo convertía en true)', () => {
    expect(validateEnv({ ...CAMPOS_REQUERIDOS, STORAGE_USE_SSL: 'false' }).STORAGE_USE_SSL).toBe(false);
    expect(validateEnv({ ...CAMPOS_REQUERIDOS }).STORAGE_USE_SSL).toBe(false);
    expect(validateEnv({ ...CAMPOS_REQUERIDOS, STORAGE_USE_SSL: 'true' }).STORAGE_USE_SSL).toBe(true);
  });

  it('STORAGE_URL: opcional, y si viene tiene que ser una URL', () => {
    expect(validateEnv({ ...CAMPOS_REQUERIDOS }).STORAGE_URL).toBeUndefined();
    expect(() => validateEnv({ ...CAMPOS_REQUERIDOS, STORAGE_URL: 'no-es-url' })).toThrow(/Variables de entorno inválidas/);
  });
});

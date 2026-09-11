import type { CookieOptions } from 'express';

/**
 * Nombres y opciones de las cookies de sesión (feat/auth-mvp, hardening).
 *
 * Centralizado acá porque `login`/`refresh`/`logout` deben usar
 * exactamente las mismas opciones (`path`, `sameSite`, `secure`) al
 * `set`/`clear` — un mismatch entre cómo se setea y cómo se limpia una
 * cookie es la forma más común de que un logout "no funcione" en la
 * práctica (el navegador la trata como una cookie distinta si el path
 * no coincide).
 */
export const ACCESS_TOKEN_COOKIE = 'bancora_access_token';
export const REFRESH_TOKEN_COOKIE = 'bancora_refresh_token';

/**
 * `secure` se activa recién en producción — en desarrollo (`http://localhost`)
 * un navegador descarta silenciosamente una cookie `Secure` sobre HTTP, lo
 * que rompería el login local. `sameSite: 'lax'` alcanza acá: el frontend
 * y la API son same-site (ambos "localhost", solo difieren en el puerto —
 * el sitio se define por dominio registrable, no por puerto), así que
 * `Lax` ya viaja en los `fetch(..., {credentials:'include'})` cross-origin
 * que hace el cliente, y de paso es la mitigación estándar de CSRF para
 * este caso (no se agrega un mecanismo de CSRF token aparte — no estaba
 * pedido y sería infraestructura no justificada para este MVP).
 */
function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

export function accessTokenCookieOptions(maxAgeMs: number): CookieOptions {
  return { ...baseOptions(), maxAge: maxAgeMs };
}

export function refreshTokenCookieOptions(maxAgeMs: number): CookieOptions {
  return { ...baseOptions(), maxAge: maxAgeMs };
}

/**
 * Convierte el formato corto de `ms`/`jsonwebtoken` ("15m", "7d", "1h",
 * "30s") a milisegundos, para `maxAge` de cookie. Parser propio en vez de
 * agregar la dependencia `ms` — el formato que usan `JWT_ACCESS_EXPIRES_IN`/
 * `JWT_REFRESH_EXPIRES_IN` es acotado y no justifica una dependencia nueva.
 */
export function parseDurationMs(duracion: string): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)$/.exec(duracion.trim());
  if (!match) throw new Error(`Formato de duración inválido: "${duracion}" (esperado ej. "15m", "7d").`);
  const valor = Number(match[1]);
  const unidad = match[2] as 'ms' | 's' | 'm' | 'h' | 'd';
  const factores: Record<'ms' | 's' | 'm' | 'h' | 'd', number> = { ms: 1, s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return valor * factores[unidad];
}

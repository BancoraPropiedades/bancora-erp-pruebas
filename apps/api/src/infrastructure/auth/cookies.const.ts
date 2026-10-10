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
 * `secure` se activa en producción, o siempre que `sameSite` sea `'none'`
 * (una cookie `SameSite=None` sin `Secure` es inválida — el navegador la
 * descarta). En desarrollo (`http://localhost`) sigue en `false`: un
 * navegador descarta silenciosamente una cookie `Secure` sobre HTTP, lo
 * que rompería el login local.
 *
 * `sameSite` viene de `COOKIE_SAME_SITE` (default `'lax'`, ver
 * `env.schema.ts`) en vez de estar hardcodeado — `Lax` alcanza mientras
 * frontend y API sean same-site (mismo dominio registrable, ej.
 * "localhost" en dev o `app.X`/`api.X` en producción); si terminan en
 * dominios registrables distintos hace falta `'none'` (roadmap de deploy,
 * Etapa 6 — no se adivina acá, se configura explícitamente por entorno).
 * De paso, `Lax` es la mitigación estándar de CSRF para el caso same-site
 * (no se agrega un mecanismo de CSRF token aparte — no estaba pedido y
 * sería infraestructura no justificada para este MVP).
 */
function baseOptions(): CookieOptions {
  const sameSite = (process.env.COOKIE_SAME_SITE as CookieOptions['sameSite']) || 'lax';
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || sameSite === 'none',
    sameSite,
    path: '/',
    // Producción con web y API en subdominios (app.X / api.X): COOKIE_DOMAIN=.X
    // hace que el servidor de la web también reciba la cookie y pueda
    // reenviarla a la API al armar páginas (2026-09-24). Vacío = solo el host
    // de la API (desarrollo: localhost comparte cookies entre puertos).
    domain: process.env.COOKIE_DOMAIN || undefined,
  };
}

export function accessTokenCookieOptions(maxAgeMs: number): CookieOptions {
  return { ...baseOptions(), maxAge: maxAgeMs };
}

export function refreshTokenCookieOptions(maxAgeMs: number): CookieOptions {
  return { ...baseOptions(), maxAge: maxAgeMs };
}

/**
 * Nonce del flujo OAuth de Google Calendar (2026-10-08): solo viaja a las
 * rutas de la integración y dura lo mismo que el `state` firmado.
 */
export const GOOGLE_OAUTH_NONCE_COOKIE = 'bancora_google_oauth';

export function googleOAuthNonceCookieOptions(maxAgeMs?: number): CookieOptions {
  return { ...baseOptions(), path: '/api/integraciones/google-calendar', ...(maxAgeMs ? { maxAge: maxAgeMs } : {}) };
}

/**
 * Convierte el formato corto de `ms`/`jsonwebtoken` ("15m", "7d", "1h",
 * "30s") a milisegundos, para `maxAge` de cookie. Parser propio en vez de
 * agregar la dependencia `ms` — el formato que usan `JWT_ACCESS_EXPIRES_IN`/
 * `JWT_REFRESH_EXPIRES_IN` es acotado y no justifica una dependencia nueva.
 */
export function parseDurationMs(duracion: string): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)$/.exec(duracion.trim());
  if (!match)
    throw new Error(`Formato de duración inválido: "${duracion}" (esperado ej. "15m", "7d").`);
  const valor = Number(match[1]);
  const unidad = match[2] as 'ms' | 's' | 'm' | 'h' | 'd';
  const factores: Record<'ms' | 's' | 'm' | 'h' | 'd', number> = {
    ms: 1,
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };
  return valor * factores[unidad];
}

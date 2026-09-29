/**
 * Base de la API — única fuente de verdad del origen (docs/01_SYSTEM_ARCHITECTURE.md §8).
 *
 * Dos URLs, porque en producción el navegador y el servidor de Next llegan
 * a la API por caminos distintos (2026-09-29, despliegue en Vercel + Render
 * con URLs gratuitas):
 *
 * - `API_URL` — la usa el **navegador**. En producción es relativa
 *   (`/api`): Vercel la reenvía a Render (`rewrites` en `next.config.mjs`),
 *   así la cookie de sesión queda en el mismo dominio que la web y el
 *   middleware/Server Components pueden leerla. `vercel.app`/`onrender.com`
 *   son sufijos públicos: sin este proxy la cookie nunca sería visible
 *   para la web.
 * - `API_INTERNAL_URL` — la usa el **servidor de Next** (`server.ts`,
 *   `middleware.ts`), que necesita una URL absoluta y va directo a Render.
 *
 * En desarrollo ambas son `http://localhost:3001/api` (localhost comparte
 * cookies entre puertos, no hace falta proxy).
 */
const API_LOCAL = 'http://localhost:3001/api';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? API_LOCAL;

export const API_INTERNAL_URL =
  process.env.API_INTERNAL_URL ?? (API_URL.startsWith('http') ? API_URL : API_LOCAL);

/** Nombres de las cookies HttpOnly de sesión — deben coincidir con `apps/api/src/infrastructure/auth/cookies.const.ts`. */
export const ACCESS_TOKEN_COOKIE = 'bancora_access_token';
export const REFRESH_TOKEN_COOKIE = 'bancora_refresh_token';

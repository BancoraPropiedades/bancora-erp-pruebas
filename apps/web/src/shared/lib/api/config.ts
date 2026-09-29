/** Base de la API — única fuente de verdad del origen (docs/01_SYSTEM_ARCHITECTURE.md §8). */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

/** Nombres de las cookies HttpOnly de sesión — deben coincidir con `apps/api/src/infrastructure/auth/cookies.const.ts`. */
export const ACCESS_TOKEN_COOKIE = 'bancora_access_token';
export const REFRESH_TOKEN_COOKIE = 'bancora_refresh_token';

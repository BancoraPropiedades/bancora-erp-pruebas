/**
 * Lecturas de la API desde Server Components, con la sesión del usuario
 * (2026-09-24). Antes las lecturas de Comercial y Operación Inmobiliaria
 * eran públicas porque el servidor de Next no tenía la cookie de sesión;
 * ahora la API las exige y este helper reenvía la cookie `HttpOnly` del
 * access token que el navegador le manda a la web (en desarrollo
 * `localhost` comparte cookies entre puertos; en producción las comparte
 * `COOKIE_DOMAIN` de la API). `middleware.ts` garantiza que llegue vigente.
 *
 * Solo para Server Components — desde el navegador se usa `client.ts`.
 */
import { cookies } from 'next/headers';
import { ApiError } from './client';
import { ACCESS_TOKEN_COOKIE, API_INTERNAL_URL } from './config';

export async function apiGetServidor<T>(path: string): Promise<T> {
  const token = (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
  const response = await fetch(`${API_INTERNAL_URL}${path}`, {
    headers: token ? { Cookie: `${ACCESS_TOKEN_COOKIE}=${token}` } : {},
    cache: 'no-store',
  });
  if (!response.ok) {
    let mensaje = response.statusText;
    try {
      const cuerpo = (await response.json()) as { message?: string | string[] };
      mensaje = Array.isArray(cuerpo.message) ? cuerpo.message.join(' — ') : (cuerpo.message ?? mensaje);
    } catch {
      // cuerpo no-JSON: queda el statusText
    }
    throw new ApiError(response.status, mensaje);
  }
  return (await response.json()) as T;
}

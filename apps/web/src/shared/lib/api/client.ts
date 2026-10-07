/**
 * Cliente HTTP mínimo hacia la API (docs/01_SYSTEM_ARCHITECTURE.md §8 —
 * Filosofía API First: el frontend nunca accede a datos salvo a través de
 * esta API). Sin librería de fetching (no hay React Query/SWR en el
 * proyecto todavía) — server components llaman `apiGet` directo en cada
 * request, y las islas de cliente usan `apiPost`/`apiPatch` para mutar.
 *
 * **Hardening (bloqueante 1, feat/auth-mvp):** la identidad de quien
 * escribe ya no viaja en ningún header ni body que este archivo arme —
 * `credentials: 'include'` le dice al navegador que adjunte la cookie
 * `HttpOnly` de sesión sola (inaccesible para este código, por diseño).
 * El backend resuelve el actor desde `request.user.sub`. Server Components
 * (que corren en el proceso de Node de Next.js, sin la cookie del
 * navegador) siguen sin poder autenticarse — por eso las pantallas que
 * necesitan sesión (Financiero, resolución de nombres de Usuario) son
 * Client Component y hacen este fetch desde el navegador.
 */
import { API_URL } from './config';
import { refreshSession } from './session-store';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function parseError(response: Response): Promise<string> {
  try {
    const cuerpo = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(cuerpo.message)) return cuerpo.message.join(' — ');
    return cuerpo.message ?? response.statusText;
  } catch {
    return response.statusText;
  }
}

async function request<T>(path: string, init?: RequestInit, permitirRefresh = true): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    // Con FormData (subida de archivos) el navegador arma el Content-Type con el boundary.
    headers: init?.body instanceof FormData ? { ...init?.headers } : { 'Content-Type': 'application/json', ...init?.headers },
    credentials: 'include',
    cache: 'no-store',
  });

  // Access token vencido/inválido: se intenta renovar una única vez (la
  // cookie de refresh viaja sola) antes de propagar el error —
  // transparente para el caller. Si el refresh también falla, la sesión
  // se da por terminada (`refreshSession()` ya limpia el estado local).
  if (response.status === 401 && permitirRefresh) {
    const renovado = await refreshSession();
    if (renovado) return request<T>(path, init, false);
  }

  if (!response.ok) throw new ApiError(response.status, await parseError(response));
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path);
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) });
}

export function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'PUT', body: JSON.stringify(body) });
}

export function apiDelete<T = void>(path: string): Promise<T> {
  return request<T>(path, { method: 'DELETE' });
}

/** Subida multipart (ej. fotos): el cuerpo es un FormData, no JSON. */
export function apiPostFormulario<T>(path: string, formulario: FormData): Promise<T> {
  return request<T>(path, { method: 'POST', body: formulario });
}

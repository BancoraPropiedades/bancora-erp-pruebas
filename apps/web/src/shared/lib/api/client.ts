/**
 * Cliente HTTP mínimo hacia la API (docs/01_SYSTEM_ARCHITECTURE.md §8 —
 * Filosofía API First: el frontend nunca accede a datos salvo a través de
 * esta API). Sin librería de fetching (no hay React Query/SWR en el
 * proyecto todavía) — server components llaman `apiGet` directo en cada
 * request, y las islas de cliente usan `apiPost`/`apiPatch` para mutar.
 *
 * `X-Usuario-Id` es el mecanismo temporal que identifica quién escribe,
 * mientras no exista login real (ver `apps/api/src/infrastructure/auth/actor.decorator.ts`
 * y `useActor()` en `shared/lib/api/actor.tsx`).
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    cache: 'no-store',
  });
  if (!response.ok) throw new ApiError(response.status, await parseError(response));
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path);
}

export function apiPost<T>(path: string, body: unknown, actorId: string): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body), headers: { 'X-Usuario-Id': actorId } });
}

export function apiPatch<T>(path: string, body: unknown, actorId: string): Promise<T> {
  return request<T>(path, { method: 'PATCH', body: JSON.stringify(body), headers: { 'X-Usuario-Id': actorId } });
}

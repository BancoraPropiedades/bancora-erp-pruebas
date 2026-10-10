/**
 * Fuente de verdad del *perfil* del usuario autenticado — módulo plano (no
 * React), leído tanto por `client.ts` (para saber si intentar un refresh
 * ante un 401) como por `useSession()` (para exponer el usuario a los
 * componentes). Reemplaza por completo al extinto
 * `ActorProvider`/`bancora.actorUsuarioId` (feat/auth-mvp).
 *
 * **Hardening (bloqueante 1): acá NUNCA vive un token.** El access y el
 * refresh token viajan exclusivamente como cookies `HttpOnly` seteadas por
 * `apps/api` (`AuthController` — ver `cookies.const.ts` del backend) —
 * inaccesibles para este archivo, para `client.ts`, y para cualquier otro
 * JavaScript del cliente, por diseño del navegador. Este módulo solo
 * guarda `{ usuario }` (perfil para mostrar, no una credencial) y ni
 * siquiera lo persiste en `localStorage`/`sessionStorage`: al montar,
 * `useSession()` llama a `GET /auth/me` (autenticado por la cookie) para
 * reconstruir el estado — así una recarga de página nunca depende de un
 * caché del lado del cliente que pueda desincronizarse de la cookie real.
 */
import { API_URL } from './config';

export interface SessionUsuario {
  id: string;
  nombreCompleto: string;
  email: string;
  rolAcceso: string;
  /** Contraseña temporal (panel de Usuarios): la app lleva a Mi cuenta hasta que la cambie. */
  debeCambiarPassword?: boolean;
}

type Listener = (usuario: SessionUsuario | null) => void;

const listeners = new Set<Listener>();
let current: SessionUsuario | null = null;

export function getUsuario(): SessionUsuario | null {
  return current;
}

export function setUsuario(usuario: SessionUsuario | null): void {
  current = usuario;
  listeners.forEach((listener) => listener(current));
}

export function subscribeSession(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Pide un access token nuevo — la cookie del refresh token viaja sola
 * (`credentials: 'include'`), nunca pasa por código JS. Sin rotación
 * (MVP): el mismo refresh token sirve hasta su propio vencimiento. Si
 * falla, limpia el estado local — un refresh inválido significa que hay
 * que loguearse de nuevo, no reintentar.
 */
export async function refreshSession(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (!response.ok) {
      setUsuario(null);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

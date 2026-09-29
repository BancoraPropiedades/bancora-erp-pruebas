'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { API_URL } from './config';
import { apiPost } from './client';
import { getUsuario, setUsuario, subscribeSession, type SessionUsuario } from './session-store';

export type SessionStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface SessionContextValue {
  usuario: SessionUsuario | null;
  roles: string[];
  status: SessionStatus;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Única fuente de la identidad del operador (feat/auth-mvp —
 * docs/00_PROJECT_VISION.md §5.1): envuelve toda la aplicación en el
 * layout raíz. Ningún componente conoce JWT, tokens ni cookies — solo
 * consume `useSession()`.
 *
 * **Hardening (bloqueante 1):** al montar, resuelve la sesión llamando a
 * `GET /auth/me` (autenticado por la cookie `HttpOnly`, invisible para
 * este código) en vez de leer algo persistido en el cliente — no hay
 * `localStorage`/`sessionStorage` de por medio en ningún punto de este
 * archivo. Esto es, a la vez, lo que hace que una recarga de página
 * "recuerde" la sesión mientras la cookie siga vigente (la llamada a
 * `/auth/me` vuelve a resolverla desde cero, autoritativa).
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuarioState] = useState<SessionUsuario | null>(getUsuario());
  const [status, setStatus] = useState<SessionStatus>('loading');

  useEffect(() => {
    // Se suscribe primero (sincrónico) y recién después dispara el fetch
    // asincrónico — así ningún cambio de `setUsuario()` (desde acá o desde
    // `client.ts` tras un refresh fallido) puede perderse por orden de
    // ejecución.
    const unsubscribe = subscribeSession((next) => {
      setUsuarioState(next);
      setStatus(next ? 'authenticated' : 'unauthenticated');
    });

    let activo = true;
    fetch(`${API_URL}/auth/me`, { credentials: 'include' })
      .then(async (res) => {
        if (!activo) return;
        if (!res.ok) {
          setUsuario(null);
          return;
        }
        const { usuario: actual } = (await res.json()) as { usuario: SessionUsuario };
        setUsuario(actual);
      })
      .catch(() => {
        if (activo) setUsuario(null);
      });

    return () => {
      activo = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiPost<{ usuario: SessionUsuario }>('/auth/login', { email, password });
    setUsuario(data.usuario);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiPost('/auth/logout', {});
    } catch {
      // El logout del lado del cliente debe completarse igual aunque la
      // request falle (red caída, etc.) — no dejar al usuario "atrapado"
      // en una sesión que ya no quiere tener activa localmente.
    }
    setUsuario(null);
  }, []);

  return (
    <SessionContext.Provider
      value={{
        usuario,
        roles: usuario ? [usuario.rolAcceso] : [],
        status,
        login,
        logout,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession() debe usarse dentro de <SessionProvider>.');
  return ctx;
}

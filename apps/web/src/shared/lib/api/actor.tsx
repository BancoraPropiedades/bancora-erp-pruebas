'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiGet } from './client';
import type { Usuario } from './types';

const STORAGE_KEY = 'bancora.actorUsuarioId';

interface ActorContextValue {
  usuarios: Usuario[];
  actorId: string | null;
  setActorId: (id: string) => void;
  cargando: boolean;
}

const ActorContext = createContext<ActorContextValue | null>(null);

/**
 * "Actuando como" — reemplazo temporal de un usuario autenticado mientras
 * no exista login real (dominio Plataforma completo). El id elegido viaja
 * como header `X-Usuario-Id` en cada escritura (ver `shared/lib/api/client.ts`)
 * y es lo único que hace falta cambiar el día que haya sesión real.
 */
export function ActorProvider({ children }: { children: ReactNode }) {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [actorId, setActorIdState] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    apiGet<Usuario[]>('/usuarios')
      .then((lista) => {
        if (!activo) return;
        setUsuarios(lista);
        const guardado = localStorage.getItem(STORAGE_KEY);
        const valido = guardado && lista.some((u) => u.id === guardado);
        setActorIdState(valido ? guardado : (lista[0]?.id ?? null));
      })
      .catch(() => {
        if (activo) setUsuarios([]);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  const setActorId = (id: string) => {
    setActorIdState(id);
    localStorage.setItem(STORAGE_KEY, id);
  };

  return (
    <ActorContext.Provider value={{ usuarios, actorId, setActorId, cargando }}>{children}</ActorContext.Provider>
  );
}

export function useActor(): ActorContextValue {
  const ctx = useContext(ActorContext);
  if (!ctx) throw new Error('useActor() debe usarse dentro de <ActorProvider>.');
  return ctx;
}

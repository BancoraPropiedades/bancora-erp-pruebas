'use client';

import { useEffect, useState } from 'react';
import { apiGet } from './client';
import type { Usuario } from './types';

/**
 * Lista de Usuarios para resolver nombres (ej. "agente asignado",
 * "remitente" de un Mensaje). Deliberadamente client-only (feat/auth-mvp):
 * `GET /usuarios` ya no es público (Fase 10 — nadie enumera el staff de
 * Bancora sin sesión) y la cookie `HttpOnly` de sesión solo la adjunta el
 * navegador en un fetch hecho desde él mismo, nunca en un fetch
 * server-side del proceso de Next.js — de ahí que esta resolución ya no
 * pueda hacerse en el `page.tsx` server que antes llamaba a
 * `apiGet('/usuarios')` directo.
 */
/**
 * Una sola petición compartida por todos los componentes montados a la vez
 * (2026-10-28: la lista de Leads muestra el agente de cada fila). Se renueva
 * pasado un minuto, para que un usuario recién creado aparezca.
 */
let enCurso: { promesa: Promise<Usuario[]>; pedidaEn: number } | null = null;
function pedirUsuarios(): Promise<Usuario[]> {
  if (!enCurso || Date.now() - enCurso.pedidaEn > 60_000) {
    const promesa = apiGet<Usuario[]>('/usuarios');
    enCurso = { promesa, pedidaEn: Date.now() };
    promesa.catch(() => {
      enCurso = null;
    });
  }
  return enCurso.promesa;
}

export function useUsuarios(): { usuarios: Usuario[]; cargando: boolean } {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    pedirUsuarios()
      .then((lista) => {
        if (activo) setUsuarios(lista);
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

  return { usuarios, cargando };
}

'use client';

import { useEffect } from 'react';

/**
 * "Vistos recientemente" del buscador (revisión de navegación, 2026-11-17):
 * las últimas fichas abiertas en este dispositivo, para volver con Ctrl+K
 * sin buscarlas. Se guardan en el navegador (no son datos de negocio:
 * título y dirección), por usuario.
 */
export type TipoReciente = 'contacto' | 'consulta' | 'propiedad' | 'oferta';

export interface Reciente {
  href: string;
  titulo: string;
  tipo: TipoReciente;
}

const CLAVE = 'bancora-recientes';
const MAXIMO = 8;

const clave = (usuarioId: string) => `${CLAVE}:${usuarioId}`;

export function leerRecientes(usuarioId: string | undefined): Reciente[] {
  if (!usuarioId) return [];
  try {
    const crudo = JSON.parse(window.localStorage.getItem(clave(usuarioId)) ?? '[]') as unknown;
    return Array.isArray(crudo)
      ? (crudo as Reciente[]).filter(
          (r) => r && typeof r.href === 'string' && typeof r.titulo === 'string',
        )
      : [];
  } catch {
    return [];
  }
}

function anotar(usuarioId: string, nuevo: Reciente): void {
  try {
    const lista = [nuevo, ...leerRecientes(usuarioId).filter((r) => r.href !== nuevo.href)].slice(
      0,
      MAXIMO,
    );
    window.localStorage.setItem(clave(usuarioId), JSON.stringify(lista));
  } catch {
    // Sin almacenamiento (modo privado, bloqueado): no hay recientes y listo.
  }
}

/** Anota la ficha abierta. Va en el detalle de cada registro. */
export function useAnotarReciente(usuarioId: string | undefined, reciente: Reciente): void {
  const { href, titulo, tipo } = reciente;
  useEffect(() => {
    if (usuarioId && titulo) anotar(usuarioId, { href, titulo, tipo });
  }, [usuarioId, href, titulo, tipo]);
}

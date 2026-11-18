'use client';

import { useUsuarios } from '@/shared/lib/api/useUsuarios';

/**
 * Resuelve el nombre del agente asignado a una Consulta — client-only porque
 * `GET /usuarios` ya no es público (feat/auth-mvp, Fase 10) y el token de
 * sesión no existe en el Server Component padre que renderiza el resto
 * del detalle.
 */
export function AgenteAsignadoLabel({ usuarioId }: { usuarioId: string | null }) {
  const { usuarios, cargando } = useUsuarios();
  if (!usuarioId) return <>Sin asignar</>;
  if (cargando) return <>…</>;
  return <>{usuarios.find((u) => u.id === usuarioId)?.nombreCompleto ?? 'Sin asignar'}</>;
}

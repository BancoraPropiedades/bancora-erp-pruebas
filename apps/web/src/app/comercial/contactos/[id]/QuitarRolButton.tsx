'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPost } from '@/shared/lib/api/client';
import { Button } from '@/shared/ui';

/**
 * Quita un rol vigente: cierra la Asignación de Rol con fecha de hoy. No la
 * borra — queda en el historial como "Cerrado" (docs/01_5_DOMAIN_MODEL.md §6).
 */
export function QuitarRolButton({ asignacionId, rolEtiqueta }: { asignacionId: string; rolEtiqueta: string }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);

  async function quitar() {
    if (!window.confirm(`¿Quitar el rol "${rolEtiqueta}"? Queda en el historial como cerrado.`)) return;
    setEnviando(true);
    try {
      await apiPost(`/asignaciones-rol/${asignacionId}/cerrar`, {});
      router.refresh();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'No se pudo quitar el rol.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Button variant="ghost" size="sm" disabled={enviando} onClick={quitar}>
      {enviando ? 'Quitando…' : 'Quitar'}
    </Button>
  );
}

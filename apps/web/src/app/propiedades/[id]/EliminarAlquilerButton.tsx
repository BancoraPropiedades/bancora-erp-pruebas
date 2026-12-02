'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiDelete } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/**
 * Eliminar un alquiler de prueba o cargado por error (2026-12-02, pedido
 * del usuario). Solo administradores; la API lo rechaza si ya tiene cobros
 * o movimientos en Tesorería. El contrato queda.
 */
export function EliminarAlquilerButton({
  contratoId,
  direccion,
}: {
  contratoId: string;
  direccion: string;
}) {
  const router = useRouter();
  const { usuario } = useSession();
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (usuario?.rolAcceso !== 'administrador') return null;

  async function eliminar() {
    setEnviando(true);
    setError(null);
    try {
      await apiDelete(`/contratos/${contratoId}/alquiler`);
      setAbierto(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el alquiler.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(v) => {
        setAbierto(v);
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          Eliminar alquiler
        </Button>
      </DialogTrigger>
      <DialogContent title="Eliminar alquiler" size="sm">
        <DialogBody>
          <p>
            Se borra el alquiler de <b>{direccion}</b> con todos sus montos y aumentos. El contrato
            queda cargado y se puede volver a activar un alquiler. <b>No se puede deshacer.</b>
          </p>
          {error && <p className={styles.error}>{error}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="danger" disabled={enviando} onClick={eliminar}>
            {enviando ? 'Eliminando…' : 'Eliminar definitivamente'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

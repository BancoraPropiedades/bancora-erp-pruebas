'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { AsignacionRol, CatalogoValor } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../contacto-detail.module.css';

/** Asignación de Rol (docs/01_5_DOMAIN_MODEL.md §2) — distinta del Rol de acceso de Usuario, no se mezclan responsabilidades. */
export function AsignarRolButton({ contactoId }: { contactoId: string }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [abierto, setAbierto] = useState(false);
  const [roles, setRoles] = useState<CatalogoValor[]>([]);
  const [rolCodigo, setRolCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/rol_contacto').then(setRoles).catch(() => setRoles([]));
  }, [abierto]);

  async function asignar() {
    if (!actorId || !rolCodigo) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<AsignacionRol>('/asignaciones-rol', { contactoId, rolCodigo }, actorId);
      setAbierto(false);
      setRolCodigo('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo asignar el rol.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Asignar rol</Button>
      </DialogTrigger>
      <DialogContent title="Asignar rol de Contacto" size="sm">
        <DialogBody>
          <div className={styles.vincular}>
            <label>
              Rol
              <select value={rolCodigo} onChange={(e) => setRolCodigo(e.target.value)}>
                <option value="">Elegir…</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.codigo}>
                    {r.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!rolCodigo || enviando} onClick={asignar}>
            {enviando ? 'Asignando…' : 'Asignar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

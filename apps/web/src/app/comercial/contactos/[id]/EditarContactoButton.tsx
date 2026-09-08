'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiPatch } from '@/shared/lib/api/client';
import type { Contacto } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../contacto-detail.module.css';

/** Edición básica de Contacto — deliberadamente no toca tipo/documento (identidad, docs/01_5_DOMAIN_MODEL.md invariante 1). */
export function EditarContactoButton({ contacto }: { contacto: Contacto }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [abierto, setAbierto] = useState(false);
  const [nombreCompleto, setNombreCompleto] = useState(contacto.nombreCompleto);
  const [email, setEmail] = useState(contacto.email ?? '');
  const [telefono, setTelefono] = useState(contacto.telefono ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    if (!actorId || !nombreCompleto) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch<Contacto>(
        `/contactos/${contacto.id}`,
        { nombreCompleto, email: email || undefined, telefono: telefono || undefined },
        actorId,
      );
      setAbierto(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Editar</Button>
      </DialogTrigger>
      <DialogContent title="Editar Contacto">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Nombre completo / razón social
              <input value={nombreCompleto} onChange={(e) => setNombreCompleto(e.target.value)} />
            </label>
            <div className={styles.formGrid}>
              <label>
                Email
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label>
                Teléfono
                <input value={telefono} onChange={(e) => setTelefono(e.target.value)} />
              </label>
            </div>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!nombreCompleto || enviando} onClick={guardar}>
            {enviando ? 'Guardando…' : 'Guardar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

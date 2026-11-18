'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Propiedad } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';

/**
 * Archivar / desarchivar una Propiedad (2026-11-12, fase 6 del plan de
 * mejoras; solo administrador). Archivada sale del listado y de los
 * selectores, pero conserva todo y se puede volver atrás.
 */
export function ArchivarPropiedadButton({ propiedad }: { propiedad: Propiedad }) {
  const router = useRouter();
  const { usuario } = useSession();
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (usuario?.rolAcceso !== 'administrador') return null;
  const archivada = Boolean(propiedad.archivadaAt);

  async function cambiar() {
    setEnviando(true);
    setError(null);
    try {
      await apiPost(`/propiedades/${propiedad.id}/${archivada ? 'desarchivar' : 'archivar'}`, {});
      setAbierto(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar.');
    } finally {
      setEnviando(false);
    }
  }

  if (archivada) {
    return (
      <Button variant="secondary" disabled={enviando} onClick={() => void cambiar()}>
        {enviando ? 'Desarchivando…' : 'Desarchivar'}
      </Button>
    );
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Archivar</Button>
      </DialogTrigger>
      <DialogContent title="Archivar propiedad" size="sm">
        <DialogBody>
          <p>
            Deja de aparecer en el listado y en los buscadores de propiedades. No se borra nada: fotos, documentos,
            contratos e historial quedan como están, y se puede desarchivar cuando quieras desde «Ver archivadas».
          </p>
          {error && <p style={{ color: 'var(--danger)' }}>{error}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={enviando} onClick={() => void cambiar()}>
            {enviando ? 'Archivando…' : 'Archivar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import {
  CampoCumpleanos,
  cumpleanosDesde,
  cumpleanosParaApi,
} from '@/features/cumpleanos/CampoCumpleanos';
import type { Contacto } from '@/shared/lib/api/types';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui';
import styles from '../contacto-detail.module.css';

/** Edición básica de Contacto — deliberadamente no toca tipo/documento (identidad, docs/01_5_DOMAIN_MODEL.md invariante 1). */
export function EditarContactoButton({ contacto }: { contacto: Contacto }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [nombreCompleto, setNombreCompleto] = useState(contacto.nombreCompleto);
  const [email, setEmail] = useState(contacto.email ?? '');
  const [telefono, setTelefono] = useState(contacto.telefono ?? '');
  const [direccionCalle, setDireccionCalle] = useState(contacto.direccionCalle ?? '');
  const [direccionAltura, setDireccionAltura] = useState(contacto.direccionAltura ?? '');
  const [direccionBarrio, setDireccionBarrio] = useState(contacto.direccionBarrio ?? '');
  const [notas, setNotas] = useState(contacto.notas ?? '');
  const [cumpleanos, setCumpleanos] = useState(() => cumpleanosDesde(contacto));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    if (!nombreCompleto) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch<Contacto>(`/contactos/${contacto.id}`, {
        nombreCompleto,
        email: email || undefined,
        telefono: telefono || undefined,
        direccionCalle: direccionCalle || undefined,
        direccionAltura: direccionAltura || undefined,
        direccionBarrio: direccionBarrio || undefined,
        notas: notas || undefined,
        ...cumpleanosParaApi(cumpleanos),
      });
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
            <div className={styles.formGrid}>
              <label>
                Calle
                <input value={direccionCalle} onChange={(e) => setDireccionCalle(e.target.value)} />
              </label>
              <label>
                Altura
                <input
                  value={direccionAltura}
                  onChange={(e) => setDireccionAltura(e.target.value)}
                />
              </label>
            </div>
            <label>
              Barrio
              <input value={direccionBarrio} onChange={(e) => setDireccionBarrio(e.target.value)} />
            </label>
            <CampoCumpleanos value={cumpleanos} onChange={setCumpleanos} />
            <label>
              Notas
              <textarea rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} />
            </label>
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

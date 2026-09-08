'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useActor } from '@/shared/lib/api/actor';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { Contacto, Titularidad } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/**
 * Alta de Titularidad (docs/01_5_DOMAIN_MODEL.md §2, §16 de
 * docs/02_DATABASE_DESIGN.md) — entidad explícita, distinta de la
 * Asignación de Rol Propietario (que se adquiere automáticamente junto
 * con la primera Titularidad, si todavía no existía).
 */
export function NuevaTitularidadButton({ propiedadId }: { propiedadId: string }) {
  const router = useRouter();
  const { actorId } = useActor();
  const [abierto, setAbierto] = useState(false);
  const [contactos, setContactos] = useState<Contacto[]>([]);
  const [contactoId, setContactoId] = useState('');
  const [porcentaje, setPorcentaje] = useState('100');
  const [vigenteDesde, setVigenteDesde] = useState(() => new Date().toISOString().slice(0, 10));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<Contacto[]>('/contactos').then(setContactos).catch(() => setContactos([]));
  }, [abierto]);

  async function crear() {
    if (!actorId || !contactoId || !porcentaje) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<Titularidad>(
        '/titularidades',
        { propiedadId, contactoId, porcentaje: Number(porcentaje), vigenteDesde },
        actorId,
      );
      setAbierto(false);
      setContactoId('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la Titularidad.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="ghost">Agregar titular</Button>
      </DialogTrigger>
      <DialogContent title="Agregar Titularidad" size="sm">
        <DialogBody>
          <div className={styles.form}>
            <label>
              Contacto (Propietario)
              <select value={contactoId} onChange={(e) => setContactoId(e.target.value)}>
                <option value="">Elegir…</option>
                {contactos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombreCompleto}
                  </option>
                ))}
              </select>
            </label>
            <div className={styles.formGrid}>
              <label>
                Porcentaje
                <input type="number" min="0.01" max="100" step="0.01" value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} />
              </label>
              <label>
                Vigente desde
                <input type="date" value={vigenteDesde} onChange={(e) => setVigenteDesde(e.target.value)} />
              </label>
            </div>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!contactoId || !porcentaje || enviando} onClick={crear}>
            {enviando ? 'Guardando…' : 'Agregar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { CatalogoValor, Contacto, Lead } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from './leads.module.css';

interface NuevoLeadButtonProps {
  /** Cuando se abre desde la ficha de un Contacto ya conocido, fija el Contacto y se salta el selector — evita el botón "muerto" de no saber para quién es el Lead. */
  contactoId?: string;
  contactoNombre?: string;
  /** "secondary" cuando vive dentro de un encabezado de sección (ej. la ficha de Contacto), como el resto de esas acciones. */
  triggerVariant?: 'primary' | 'secondary';
}

/** Alta manual de Lead — el resto de las altas (importación) es un pipeline fuera de alcance de esta etapa. */
export function NuevoLeadButton({ contactoId: contactoIdFijo, contactoNombre, triggerVariant = 'primary' }: NuevoLeadButtonProps = {}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [contactos, setContactos] = useState<Contacto[]>([]);
  const [origenes, setOrigenes] = useState<CatalogoValor[]>([]);
  const [prioridades, setPrioridades] = useState<CatalogoValor[]>([]);
  const [contactoId, setContactoId] = useState(contactoIdFijo ?? '');
  const [origenCodigo, setOrigenCodigo] = useState('');
  const [prioridadCodigo, setPrioridadCodigo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto || contactoIdFijo) return;
    apiGet<Contacto[]>('/contactos').then(setContactos).catch(() => setContactos([]));
  }, [abierto, contactoIdFijo]);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/origen_lead').then(setOrigenes).catch(() => setOrigenes([]));
    apiGet<CatalogoValor[]>('/catalogos/prioridad_lead').then(setPrioridades).catch(() => setPrioridades([]));
  }, [abierto]);

  async function crear() {
    if (!contactoId || !origenCodigo) return;
    setEnviando(true);
    setError(null);
    try {
      const lead = await apiPost<Lead>(
        '/leads',
        { contactoId, origenCodigo, prioridadCodigo: prioridadCodigo || undefined },
      );
      setAbierto(false);
      router.push(`/comercial/leads/${lead.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el Lead.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant={triggerVariant}>Nuevo Lead</Button>
      </DialogTrigger>
      <DialogContent title="Nuevo Lead">
        <DialogBody>
          <div className={styles.form}>
            {contactoIdFijo ? (
              <label>
                Contacto
                <input value={contactoNombre ?? contactoIdFijo} disabled />
              </label>
            ) : (
              <label>
                Contacto
                <select value={contactoId} onChange={(e) => setContactoId(e.target.value)}>
                  <option value="">Elegir…</option>
                  {contactos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombreCompleto}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Origen
              <select value={origenCodigo} onChange={(e) => setOrigenCodigo(e.target.value)}>
                <option value="">Elegir…</option>
                {origenes.map((o) => (
                  <option key={o.id} value={o.codigo}>
                    {o.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Prioridad (opcional)
              <select value={prioridadCodigo} onChange={(e) => setPrioridadCodigo(e.target.value)}>
                <option value="">Sin definir</option>
                {prioridades.map((p) => (
                  <option key={p.id} value={p.codigo}>
                    {p.etiqueta}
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
          <Button variant="primary" disabled={!contactoId || !origenCodigo || enviando} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear Lead'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

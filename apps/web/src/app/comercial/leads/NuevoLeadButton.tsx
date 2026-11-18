'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAperturaRemota } from '@/features/nuevo/nuevo';
import { ContactoSelector } from '@/features/contacto-selector/ContactoSelector';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import type { CatalogoValor, Lead } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import { MAX_DESCRIPCION_LEAD } from './[id]/DescripcionLead';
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
  // Desde "+ Nuevo": solo el alta suelta, no la de la ficha de un contacto.
  useAperturaRemota(contactoIdFijo ? undefined : 'lead', () => setAbierto(true));
  const [origenes, setOrigenes] = useState<CatalogoValor[]>([]);
  const [prioridades, setPrioridades] = useState<CatalogoValor[]>([]);
  const [contactoId, setContactoId] = useState(contactoIdFijo ?? '');
  const [origenCodigo, setOrigenCodigo] = useState('');
  const [prioridadCodigo, setPrioridadCodigo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const { usuario } = useSession();
  const { usuarios } = useUsuarios();
  const [agenteAsignadoId, setAgenteAsignadoId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Por defecto, quien lo carga: es lo más habitual y evita Leads sin nadie que los siga.
  useEffect(() => {
    if (abierto && !agenteAsignadoId && usuario && usuarios.some((u) => u.id === usuario.id)) setAgenteAsignadoId(usuario.id);
  }, [abierto, agenteAsignadoId, usuario, usuarios]);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/origen_lead').then(setOrigenes).catch(() => setOrigenes([]));
    apiGet<CatalogoValor[]>('/catalogos/prioridad_lead').then(setPrioridades).catch(() => setPrioridades([]));
  }, [abierto]);

  // La descripción es obligatoria en el alta manual: sin ella el Lead no dice qué pidió el contacto.
  const valido = Boolean(contactoId && origenCodigo && agenteAsignadoId && descripcion.trim());

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      const lead = await apiPost<Lead>(
        '/leads',
        { contactoId, origenCodigo, prioridadCodigo: prioridadCodigo || undefined, agenteAsignadoId, descripcion },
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
                <ContactoSelector value={contactoId} onChange={(id) => setContactoId(id)} />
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
              Agente a cargo
              <select value={agenteAsignadoId} onChange={(e) => setAgenteAsignadoId(e.target.value)}>
                <option value="">Elegir…</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombreCompleto}
                    {u.id === usuario?.id ? ' (vos)' : ''}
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
            <label>
              Qué busca
              <textarea
                rows={5}
                maxLength={MAX_DESCRIPCION_LEAD}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Qué pidió, para qué operación, zona, presupuesto, plazos, cómo prefiere que lo contacten…"
              />
            </label>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear Lead'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import type { CatalogoValor, Contacto, EventoAgenda, Propiedad } from '@/shared/lib/api/types';
import { Button, Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger } from '@/shared/ui';
import styles from '../productividad.module.css';

const HOY_HORA = () => {
  const ahora = new Date();
  ahora.setMinutes(ahora.getMinutes() - ahora.getTimezoneOffset());
  return ahora.toISOString().slice(0, 16);
};

/** Alta de Evento de Agenda (visita/firma/llamado/vencimiento/reunión) — docs/01_5_DOMAIN_MODEL.md §3. */
export function NuevoEventoButton({ onCreado }: { onCreado?: () => void }) {
  const { usuarios } = useUsuarios();
  const [abierto, setAbierto] = useState(false);
  const [tiposEvento, setTiposEvento] = useState<CatalogoValor[]>([]);
  const [contactos, setContactos] = useState<Contacto[]>([]);
  const [propiedades, setPropiedades] = useState<Propiedad[]>([]);

  const [tipoEventoCodigo, setTipoEventoCodigo] = useState('');
  const [titulo, setTitulo] = useState('');
  const [fechaHora, setFechaHora] = useState(HOY_HORA());
  const [agenteAsignadoId, setAgenteAsignadoId] = useState('');
  const [contactoId, setContactoId] = useState('');
  const [propiedadId, setPropiedadId] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    apiGet<CatalogoValor[]>('/catalogos/tipo_evento_agenda').then(setTiposEvento).catch(() => setTiposEvento([]));
    apiGet<Contacto[]>('/contactos').then(setContactos).catch(() => setContactos([]));
    apiGet<Propiedad[]>('/propiedades').then(setPropiedades).catch(() => setPropiedades([]));
  }, [abierto]);

  const valido = tipoEventoCodigo !== '' && titulo.trim() !== '' && fechaHora !== '' && agenteAsignadoId !== '';

  async function crear() {
    if (!valido) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPost<EventoAgenda>('/eventos-agenda', {
        tipoEventoCodigo,
        titulo,
        fechaHora: new Date(fechaHora).toISOString(),
        agenteAsignadoId,
        contactoId: contactoId || undefined,
        propiedadId: propiedadId || undefined,
      });
      setAbierto(false);
      setTitulo('');
      setContactoId('');
      setPropiedadId('');
      onCreado?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el Evento de Agenda.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="primary">Nuevo Evento</Button>
      </DialogTrigger>
      <DialogContent title="Nuevo Evento de Agenda">
        <DialogBody>
          <div className={styles.form}>
            <div className={styles.formGrid}>
              <label>
                Tipo
                <select value={tipoEventoCodigo} onChange={(e) => setTipoEventoCodigo(e.target.value)}>
                  <option value="">Elegir…</option>
                  {tiposEvento.map((t) => (
                    <option key={t.id} value={t.codigo}>
                      {t.etiqueta}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Agente responsable
                <select value={agenteAsignadoId} onChange={(e) => setAgenteAsignadoId(e.target.value)}>
                  <option value="">Elegir…</option>
                  {usuarios.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombreCompleto}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Título
              <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej. Visita con familia Gómez" />
            </label>
            <label>
              Fecha y hora
              <input type="datetime-local" value={fechaHora} onChange={(e) => setFechaHora(e.target.value)} />
            </label>
            <div className={styles.formGrid}>
              <label>
                Contacto (opcional)
                <select value={contactoId} onChange={(e) => setContactoId(e.target.value)}>
                  <option value="">Sin Contacto asociado</option>
                  {contactos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombreCompleto}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Propiedad (opcional)
                <select value={propiedadId} onChange={(e) => setPropiedadId(e.target.value)}>
                  <option value="">Sin Propiedad asociada</option>
                  {propiedades.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.direccionCalle} {p.direccionAltura}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {error && <p className={styles.error}>{error}</p>}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={!valido || enviando} onClick={crear}>
            {enviando ? 'Creando…' : 'Crear Evento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

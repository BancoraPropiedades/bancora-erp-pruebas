'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import type { EstadoPropiedad, Propiedad } from '@/shared/lib/api/types';
import { estadoPropiedad, ESTADOS_PROPIEDAD } from '@/shared/lib/estado-propiedad';
import { formatDia } from '@/shared/lib/format';
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/**
 * Estado comercial de la Propiedad en el encabezado de la ficha, con un menú
 * para cambiarlo. Desde 2026-10-10 cada cambio pide su motivo (obligatorio),
 * que queda en la bitácora de la pestaña Historial.
 */
export function EstadoPropiedadSelector({ propiedad }: { propiedad: Propiedad }) {
  const router = useRouter();
  const [destino, setDestino] = useState<EstadoPropiedad | null>(null);
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actual = estadoPropiedad(propiedad.estado);

  function elegir(estado: EstadoPropiedad) {
    if (estado === propiedad.estado) return;
    setDestino(estado);
    setNota('');
    setError(null);
  }

  async function confirmar() {
    if (!destino || nota.trim().length < 3) return;
    setEnviando(true);
    setError(null);
    try {
      await apiPatch(`/propiedades/${propiedad.id}/estado`, { estado: destino, nota: nota.trim() });
      setDestino(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado.');
    } finally {
      setEnviando(false);
    }
  }

  const nuevo = destino ? estadoPropiedad(destino) : null;

  return (
    <div className={styles.estadoBloque}>
      <Badge variant={actual.variante}>{actual.etiqueta}</Badge>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={enviando}>
            Cambiar estado
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>
            {propiedad.estadoActualizadoEn ? `Desde el ${formatDia(propiedad.estadoActualizadoEn)}` : 'Estado de la propiedad'}
          </DropdownMenuLabel>
          {ESTADOS_PROPIEDAD.map((e) => (
            <DropdownMenuItem key={e.valor} disabled={e.valor === propiedad.estado} onSelect={() => elegir(e.valor)}>
              {e.etiqueta}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={destino !== null} onOpenChange={(abierto) => !abierto && setDestino(null)}>
        <DialogContent title="Cambiar estado" size="sm">
          <DialogBody>
            <div className={styles.cambioEstado}>
              <p className={styles.transicion}>
                <Badge variant={actual.variante}>{actual.etiqueta}</Badge>
                <span aria-hidden>→</span>
                {nuevo && <Badge variant={nuevo.variante}>{nuevo.etiqueta}</Badge>}
              </p>
              <label className={styles.campoNota}>
                Motivo (obligatorio)
                <textarea
                  rows={3}
                  autoFocus
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder="Ej. Reservada por Juan Pérez, seña de USD 2.000 hasta el 30/10"
                  maxLength={2000}
                />
              </label>
              <p className={styles.ayudaNota}>Queda en la pestaña Historial para saber a qué se debió el cambio.</p>
              {error && <p className={styles.errorNota}>{error}</p>}
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDestino(null)}>
              Cancelar
            </Button>
            <Button variant="primary" disabled={nota.trim().length < 3 || enviando} onClick={confirmar}>
              {enviando ? 'Guardando…' : 'Cambiar estado'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

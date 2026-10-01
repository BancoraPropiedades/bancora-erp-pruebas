'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiPatch } from '@/shared/lib/api/client';
import type { EstadoPropiedad, Propiedad } from '@/shared/lib/api/types';
import { estadoPropiedad, ESTADOS_PROPIEDAD } from '@/shared/lib/estado-propiedad';
import { formatDia } from '@/shared/lib/format';
import { Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/** Estado comercial de la Propiedad en el encabezado de la ficha, con un menú para cambiarlo. */
export function EstadoPropiedadSelector({ propiedad }: { propiedad: Propiedad }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const actual = estadoPropiedad(propiedad.estado);

  async function cambiar(estado: EstadoPropiedad) {
    if (estado === propiedad.estado) return;
    setEnviando(true);
    try {
      await apiPatch(`/propiedades/${propiedad.id}/estado`, { estado });
      router.refresh();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'No se pudo cambiar el estado.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={styles.estadoBloque}>
      <Badge variant={actual.variante}>{actual.etiqueta}</Badge>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={enviando}>
            {enviando ? 'Guardando…' : 'Cambiar estado'}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>
            {propiedad.estadoActualizadoEn ? `Desde el ${formatDia(propiedad.estadoActualizadoEn)}` : 'Estado de la propiedad'}
          </DropdownMenuLabel>
          {ESTADOS_PROPIEDAD.map((e) => (
            <DropdownMenuItem key={e.valor} disabled={e.valor === propiedad.estado} onSelect={() => void cambiar(e.valor)}>
              {e.etiqueta}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

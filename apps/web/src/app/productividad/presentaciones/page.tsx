'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { EstadoPresentacion, Presentacion } from '@/shared/lib/api/types';
import { PresentationIcon } from '@/shared/lib/icons';
import { formatFecha } from '@/shared/lib/format';
import { Badge, Button, DataTable, EmptyState } from '@/shared/ui';
import type { BadgeVariant } from '@/shared/ui';
import { NuevaPresentacionButton } from './NuevaPresentacionButton';
import styles from '../productividad.module.css';

const VARIANTE_ESTADO: Record<EstadoPresentacion, BadgeVariant> = {
  BORRADOR: 'neutral',
  GENERANDO: 'info',
  LISTA: 'success',
  ERROR: 'danger',
};

const ETIQUETA_ESTADO: Record<EstadoPresentacion, string> = {
  BORRADOR: 'Borrador',
  GENERANDO: 'Generando…',
  LISTA: 'Lista',
  ERROR: 'Error',
};

function DescargarBoton({ id }: { id: string }) {
  const [descargando, setDescargando] = useState(false);

  async function descargar() {
    setDescargando(true);
    try {
      const { url } = await apiGet<{ url: string }>(`/productividad/presentaciones/${id}/descargar`);
      window.open(url, '_blank');
    } finally {
      setDescargando(false);
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={descargar} disabled={descargando}>
      {descargando ? 'Preparando…' : 'Descargar'}
    </Button>
  );
}

export default function PresentacionesPage() {
  const [presentaciones, setPresentaciones] = useState<Presentacion[] | null>(null);

  const recargar = useCallback(() => {
    apiGet<Presentacion[]>('/productividad/presentaciones')
      .then(setPresentaciones)
      .catch(() => setPresentaciones([]));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  if (presentaciones === null) return null;

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Presentaciones</h1>
          <p className={styles.subtitle}>
            Generadas con IA a partir de una plantilla + una idea en texto libre —{' '}
            <Link href="/productividad/presentaciones/plantillas" className={styles.link}>
              gestionar plantillas
            </Link>
            .
          </p>
        </div>
        <NuevaPresentacionButton onGenerada={recargar} />
      </div>

      {presentaciones.length === 0 ? (
        <EmptyState icon={PresentationIcon} title="Todavía no hay Presentaciones" description="Generá la primera desde una plantilla existente." />
      ) : (
        <DataTable minWidth={720}>
          <colgroup>
            <col />
            <col style={{ width: '20%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '9rem' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Título</th>
              <th>Plantilla</th>
              <th>Estado</th>
              <th>Fecha</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {presentaciones.map((presentacion) => (
              <tr key={presentacion.id}>
                <td>
                  <strong>{presentacion.titulo}</strong>
                  {presentacion.estado === 'ERROR' && presentacion.errorMensaje && (
                    <div className={styles.error}>{presentacion.errorMensaje}</div>
                  )}
                </td>
                <td>{presentacion.plantilla.nombre}</td>
                <td>
                  <Badge variant={VARIANTE_ESTADO[presentacion.estado]}>{ETIQUETA_ESTADO[presentacion.estado]}</Badge>
                </td>
                <td>{formatFecha(presentacion.createdAt)}</td>
                <td>{presentacion.estado === 'LISTA' && <DescargarBoton id={presentacion.id} />}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

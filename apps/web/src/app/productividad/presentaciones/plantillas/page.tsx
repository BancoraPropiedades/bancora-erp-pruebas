'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { PlantillaPresentacion } from '@/shared/lib/api/types';
import { FolderIcon } from '@/shared/lib/icons';
import { DataTable, EmptyState } from '@/shared/ui';
import { NuevaPlantillaButton } from './NuevaPlantillaButton';
import styles from '../../productividad.module.css';

export default function PlantillasPresentacionPage() {
  const [plantillas, setPlantillas] = useState<PlantillaPresentacion[] | null>(null);

  const recargar = useCallback(() => {
    apiGet<PlantillaPresentacion[]>('/productividad/presentaciones/plantillas')
      .then(setPlantillas)
      .catch(() => setPlantillas([]));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  if (plantillas === null) return null;

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Plantillas de presentación</h1>
          <p className={styles.subtitle}>
            Identidad visual + estructura de diapositivas. La IA redacta el contenido de cada una al generar una presentación —{' '}
            <Link href="/productividad/presentaciones" className={styles.link}>
              ver Presentaciones generadas
            </Link>
            .
          </p>
        </div>
        <NuevaPlantillaButton onCreada={recargar} />
      </div>

      {plantillas.length === 0 ? (
        <EmptyState icon={FolderIcon} title="Todavía no hay plantillas" description="Creá la primera para poder generar Presentaciones." />
      ) : (
        <DataTable minWidth={640}>
          <colgroup>
            <col />
            <col style={{ width: '20%' }} />
            <col style={{ width: '24%' }} />
            <col style={{ width: '14%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Colores</th>
              <th>Tipografías</th>
              <th>Diapositivas</th>
            </tr>
          </thead>
          <tbody>
            {plantillas.map((plantilla) => (
              <tr key={plantilla.id}>
                <td>
                  <strong>{plantilla.nombre}</strong>
                  {plantilla.descripcion && <div className={styles.subtitle}>{plantilla.descripcion}</div>}
                </td>
                <td>
                  <span className={styles.swatchGroup}>
                    <span className={styles.swatch} style={{ background: plantilla.colorPrimario }} title={plantilla.colorPrimario} />
                    <span className={styles.swatch} style={{ background: plantilla.colorSecundario }} title={plantilla.colorSecundario} />
                    <span className={styles.swatch} style={{ background: plantilla.colorAcento }} title={plantilla.colorAcento} />
                  </span>
                </td>
                <td>
                  {plantilla.fuenteTitulo} / {plantilla.fuenteTexto}
                </td>
                <td>{plantilla.slides.length}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { EstadoTarea, PrioridadTarea, Tarea } from '@/shared/lib/api/types';
import { formatFecha, hoyISOArgentina } from '@/shared/lib/format';
import { Badge, Button, EmptyState, Switch } from '@/shared/ui';
import { CheckIcon } from '@/shared/lib/icons';
import { NuevaTareaButton } from './NuevaTareaButton';
import styles from '../productividad.module.css';

const ETIQUETA_PRIORIDAD: Record<PrioridadTarea, string> = { BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta' };
const VARIANTE_PRIORIDAD: Record<PrioridadTarea, 'neutral' | 'warning' | 'danger'> = {
  BAJA: 'neutral',
  MEDIA: 'warning',
  ALTA: 'danger',
};
const ETIQUETA_ESTADO: Record<EstadoTarea, string> = {
  PENDIENTE: 'Pendiente',
  EN_PROGRESO: 'En progreso',
  COMPLETADA: 'Completada',
  CANCELADA: 'Cancelada',
};
const VARIANTE_ESTADO: Record<EstadoTarea, 'neutral' | 'info' | 'success' | 'danger'> = {
  PENDIENTE: 'neutral',
  EN_PROGRESO: 'info',
  COMPLETADA: 'success',
  CANCELADA: 'danger',
};

/**
 * Panel de gestión de Tareas (2026-09-22, pedido directo del cliente): qué
 * debe hacer cada agente. Toggle "Mías/Todo el equipo" filtra en el
 * cliente con `useSession()` — mismo patrón que `MisPendientes.tsx` — en
 * vez de refetchear con un query param distinto.
 */
export default function TareasPage() {
  const { usuario } = useSession();
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const [soloMias, setSoloMias] = useState(true);

  const recargar = useCallback(() => {
    apiGet<Tarea[]>('/tareas')
      .then(setTareas)
      .catch(() => setTareas([]));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  async function cambiarEstado(id: string, estado: EstadoTarea) {
    await apiPatch(`/tareas/${id}/estado`, { estado });
    recargar();
  }

  if (tareas === null) return null;

  const hoyISO = hoyISOArgentina();
  const visibles = (soloMias && usuario ? tareas.filter((t) => t.asignadoAId === usuario.id) : tareas)
    .slice()
    .sort((a, b) => (a.fechaVencimiento ?? '9999').localeCompare(b.fechaVencimiento ?? '9999'));

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Tareas</h1>
          <p className={styles.subtitle}>Qué debe hacer cada agente del equipo — asignación, prioridad y vencimiento.</p>
        </div>
        <NuevaTareaButton onCreada={recargar} />
      </div>

      <label className={styles.toggleRow}>
        <Switch checked={soloMias} onCheckedChange={setSoloMias} />
        Solo mis tareas
      </label>

      {visibles.length === 0 ? (
        <EmptyState
          icon={CheckIcon}
          title="Sin tareas"
          description={soloMias ? 'No tenés tareas propias en curso.' : 'Todavía no se cargó ninguna Tarea.'}
        />
      ) : (
        <div className={styles.ledger}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Título</th>
                <th>Asignada a</th>
                <th>Prioridad</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((tarea) => {
                const vencida = !!tarea.fechaVencimiento && tarea.fechaVencimiento.slice(0, 10) < hoyISO && tarea.estado === 'PENDIENTE';
                return (
                  <tr key={tarea.id}>
                    <td>
                      <div>{tarea.titulo}</div>
                      {tarea.descripcion && <div className={styles.rowMetaSmall}>{tarea.descripcion}</div>}
                    </td>
                    <td>{tarea.asignadoA.nombreCompleto}</td>
                    <td>
                      <Badge variant={VARIANTE_PRIORIDAD[tarea.prioridad]}>{ETIQUETA_PRIORIDAD[tarea.prioridad]}</Badge>
                    </td>
                    <td className={vencida ? styles.overdue : undefined}>{formatFecha(tarea.fechaVencimiento) }</td>
                    <td>
                      <Badge variant={VARIANTE_ESTADO[tarea.estado]}>{ETIQUETA_ESTADO[tarea.estado]}</Badge>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        {tarea.estado === 'PENDIENTE' && (
                          <Button size="sm" variant="ghost" onClick={() => cambiarEstado(tarea.id, 'EN_PROGRESO')}>
                            Iniciar
                          </Button>
                        )}
                        {tarea.estado === 'EN_PROGRESO' && (
                          <Button size="sm" variant="ghost" onClick={() => cambiarEstado(tarea.id, 'COMPLETADA')}>
                            Completar
                          </Button>
                        )}
                        {(tarea.estado === 'PENDIENTE' || tarea.estado === 'EN_PROGRESO') && (
                          <Button size="sm" variant="ghost" onClick={() => cambiarEstado(tarea.id, 'CANCELADA')}>
                            Cancelar
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

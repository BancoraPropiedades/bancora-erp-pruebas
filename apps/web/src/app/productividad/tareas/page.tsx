'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { EstadoTarea, PrioridadTarea, Tarea } from '@/shared/lib/api/types';
import { formatDia, hoyISOArgentina } from '@/shared/lib/format';
import { Badge, Button, EmptyState, Switch } from '@/shared/ui';
import { CheckIcon } from '@/shared/lib/icons';
import { EtiquetaChip, useEtiquetasTarea } from './etiquetas';
import { EtiquetarTareaMenu } from './EtiquetarTareaMenu';
import { GestionEtiquetasDialog } from './GestionEtiquetasDialog';
import { TareaDialog } from './TareaDialog';
import styles from '../productividad.module.css';

const ETIQUETA_PRIORIDAD: Record<PrioridadTarea, string> = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
};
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
 * vez de refetchear con un query param distinto. Desde 2026-10-07 cada
 * Tarea lleva etiquetas de color del catálogo compartido y el listado se
 * filtra por ellas (también en el cliente: muestra tareas con al menos una).
 */
export default function TareasPage() {
  const { usuario, roles } = useSession();
  // Solo el administrador crea, edita y cancela (2026-09-24); el agente avanza sus propias Tareas.
  const esAdmin = roles.includes('administrador');
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const [soloMias, setSoloMias] = useState(true);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const { etiquetas, recargar: recargarEtiquetas } = useEtiquetasTarea();
  const [filtroEtiquetas, setFiltroEtiquetas] = useState<string[]>([]);

  const recargar = useCallback(() => {
    apiGet<Tarea[]>('/tareas')
      .then(setTareas)
      .catch(() => setTareas([]));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  async function cambiarEstado(id: string, estado: EstadoTarea) {
    setErrorAccion(null);
    try {
      await apiPatch(`/tareas/${id}/estado`, { estado });
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : 'No se pudo cambiar el estado de la Tarea.',
      );
    }
    recargar();
  }

  if (tareas === null) return null;

  const hoyISO = hoyISOArgentina();
  const base = soloMias && usuario ? tareas.filter((t) => t.asignadoAId === usuario.id) : tareas;
  // Un filtro con una etiqueta que se archivó mientras tanto no debe dejar la lista vacía.
  const filtroActivo = filtroEtiquetas.filter((id) => etiquetas.some((e) => e.id === id));
  const cantidadPorEtiqueta = new Map<string, number>();
  for (const t of base) {
    for (const { etiqueta } of t.etiquetas) {
      cantidadPorEtiqueta.set(etiqueta.id, (cantidadPorEtiqueta.get(etiqueta.id) ?? 0) + 1);
    }
  }
  const visibles = base
    .filter(
      (t) =>
        filtroActivo.length === 0 || t.etiquetas.some(({ etiqueta }) => filtroActivo.includes(etiqueta.id)),
    )
    .slice()
    .sort((a, b) => (a.fechaVencimiento ?? '9999').localeCompare(b.fechaVencimiento ?? '9999'));

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Tareas</h1>
          <p className={styles.subtitle}>
            Qué debe hacer cada agente del equipo — asignación, prioridad y vencimiento.
          </p>
        </div>
        {esAdmin && (
          <div className={styles.headerActions}>
            <GestionEtiquetasDialog
              etiquetas={etiquetas}
              onCambio={() => {
                recargarEtiquetas();
                recargar();
              }}
            />
            <TareaDialog etiquetas={etiquetas} onGuardada={recargar} />
          </div>
        )}
      </div>

      <label className={styles.toggleRow}>
        <Switch checked={soloMias} onCheckedChange={setSoloMias} />
        Solo mis tareas
      </label>

      {etiquetas.length > 0 && (
        <div className={styles.filtroEtiquetas} role="group" aria-label="Filtrar por etiqueta">
          <span>Etiquetas:</span>
          {etiquetas.map((e) => {
            const activa = filtroActivo.includes(e.id);
            return (
              <EtiquetaChip
                key={e.id}
                etiqueta={e}
                activa={activa}
                sufijo={String(cantidadPorEtiqueta.get(e.id) ?? 0)}
                onClick={() =>
                  setFiltroEtiquetas(
                    activa ? filtroActivo.filter((id) => id !== e.id) : [...filtroActivo, e.id],
                  )
                }
              />
            );
          })}
          {filtroActivo.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setFiltroEtiquetas([])}>
              Ver todas
            </Button>
          )}
        </div>
      )}

      {errorAccion && <p className={styles.error}>{errorAccion}</p>}

      {visibles.length === 0 ? (
        <EmptyState
          icon={CheckIcon}
          title="Sin tareas"
          description={
            filtroActivo.length > 0
              ? 'Ninguna Tarea tiene las etiquetas elegidas.'
              : soloMias
                ? 'No tenés tareas propias en curso.'
                : 'Todavía no se cargó ninguna Tarea.'
          }
        />
      ) : (
        <div className={styles.ledger}>
          <table className={styles.table}>
            <colgroup>
              <col />
              <col style={{ width: '17%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '12%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '22rem' }} />
            </colgroup>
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
                const abierta = tarea.estado === 'PENDIENTE' || tarea.estado === 'EN_PROGRESO';
                const esPropia = tarea.asignadoAId === usuario?.id;
                const puedeAvanzar = abierta && (esAdmin || esPropia);
                const vencida =
                  abierta &&
                  !!tarea.fechaVencimiento &&
                  tarea.fechaVencimiento.slice(0, 10) < hoyISO;
                return (
                  <tr key={tarea.id}>
                    <td>
                      <div>{tarea.titulo}</div>
                      {tarea.descripcion && (
                        <div className={styles.rowMetaSmall}>{tarea.descripcion}</div>
                      )}
                      {tarea.etiquetas.length > 0 && (
                        <div className={`${styles.etiquetas} ${styles.tituloEtiquetas}`}>
                          {tarea.etiquetas.map(({ etiqueta }) => (
                            <EtiquetaChip key={etiqueta.id} etiqueta={etiqueta} />
                          ))}
                        </div>
                      )}
                    </td>
                    <td>{tarea.asignadoA.nombreCompleto}</td>
                    <td>
                      <Badge variant={VARIANTE_PRIORIDAD[tarea.prioridad]}>
                        {ETIQUETA_PRIORIDAD[tarea.prioridad]}
                      </Badge>
                    </td>
                    <td className={vencida ? styles.overdue : undefined}>
                      {formatDia(tarea.fechaVencimiento)}
                    </td>
                    <td>
                      <Badge variant={VARIANTE_ESTADO[tarea.estado]}>
                        {ETIQUETA_ESTADO[tarea.estado]}
                      </Badge>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        {puedeAvanzar && tarea.estado === 'PENDIENTE' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => cambiarEstado(tarea.id, 'EN_PROGRESO')}
                          >
                            Iniciar
                          </Button>
                        )}
                        {puedeAvanzar && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => cambiarEstado(tarea.id, 'COMPLETADA')}
                          >
                            Completar
                          </Button>
                        )}
                        {(esAdmin || esPropia) && (
                          <EtiquetarTareaMenu
                            tarea={tarea}
                            etiquetas={etiquetas}
                            onCambio={recargar}
                            onError={setErrorAccion}
                          />
                        )}
                        {esAdmin && abierta && (
                          <TareaDialog tarea={tarea} etiquetas={etiquetas} onGuardada={recargar} />
                        )}
                        {esAdmin && abierta && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => cambiarEstado(tarea.id, 'CANCELADA')}
                          >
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

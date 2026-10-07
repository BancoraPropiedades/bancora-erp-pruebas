'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPatch } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { EstadoTarea, PrioridadTarea, Tarea } from '@/shared/lib/api/types';
import { formatDia, hoyISOArgentina } from '@/shared/lib/format';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  DataTableActions,
  EmptyState,
  IconButton,
  Switch,
  dataTable,
} from '@/shared/ui';
import { CheckCircleIcon, CheckIcon, PlayIcon } from '@/shared/lib/icons';
import { CancelarTareaButton } from './CancelarTareaButton';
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

function estaAbierta(tarea: Tarea): boolean {
  return tarea.estado === 'PENDIENTE' || tarea.estado === 'EN_PROGRESO';
}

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
    // Abiertas primero; dentro de cada grupo, por vencimiento (sin fecha al final).
    .sort(
      (a, b) =>
        Number(!estaAbierta(a)) - Number(!estaAbierta(b)) ||
        (a.fechaVencimiento ?? '9999').localeCompare(b.fechaVencimiento ?? '9999'),
    );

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

      <div className={styles.toolbar}>
        <label className={styles.toggleRow}>
          <Switch checked={soloMias} onCheckedChange={setSoloMias} />
          Solo mis tareas
        </label>

      {etiquetas.length > 0 && (
        <div className={styles.filtroEtiquetas} role="group" aria-label="Filtrar por etiqueta">
          <span className={styles.toolbarLabel}>Etiquetas</span>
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
      </div>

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
        <DataTable
          // Columnas fijas ≈ 730px: el mínimo deja ~300px para el título; por debajo, scroll horizontal.
          minWidth={1040}
          aria-label="Tareas"
        >
          <colgroup>
            <col />
            <col style={{ width: '12rem' }} />
            <col style={{ width: '6.5rem' }} />
            <col style={{ width: '9rem' }} />
            <col style={{ width: '8rem' }} />
            <col style={{ width: '10rem' }} />
          </colgroup>
          <thead>
            <tr>
              <th>Tarea</th>
              <th>Asignada a</th>
              <th>Prioridad</th>
              <th>Vencimiento</th>
              <th>Estado</th>
              <th className={dataTable.columnaAcciones}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((tarea) => {
              const abierta = estaAbierta(tarea);
              const esPropia = tarea.asignadoAId === usuario?.id;
              const puedeAvanzar = abierta && (esAdmin || esPropia);
              const vencida =
                abierta && !!tarea.fechaVencimiento && tarea.fechaVencimiento.slice(0, 10) < hoyISO;
              return (
                <tr key={tarea.id} className={abierta ? undefined : dataTable.atenuada}>
                  <td>
                    <span className={styles.tareaTitulo}>{tarea.titulo}</span>
                    {tarea.descripcion && <span className={dataTable.secundario}>{tarea.descripcion}</span>}
                    {tarea.etiquetas.length > 0 && (
                      <div className={`${styles.etiquetas} ${styles.tituloEtiquetas}`}>
                        {tarea.etiquetas.map(({ etiqueta }) => (
                          <EtiquetaChip key={etiqueta.id} etiqueta={etiqueta} />
                        ))}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={styles.persona}>
                      <Avatar name={tarea.asignadoA.nombreCompleto} size="sm" />
                      {tarea.asignadoA.nombreCompleto}
                    </span>
                  </td>
                  <td>
                    <Badge variant={VARIANTE_PRIORIDAD[tarea.prioridad]}>
                      {ETIQUETA_PRIORIDAD[tarea.prioridad]}
                    </Badge>
                  </td>
                  <td>
                    {tarea.fechaVencimiento ? (
                      <>
                        <span className={vencida ? styles.overdue : undefined}>
                          {formatDia(tarea.fechaVencimiento)}
                        </span>
                        {vencida && <span className={styles.vencidaNota}>Vencida</span>}
                      </>
                    ) : (
                      <span className={dataTable.vacio}>Sin fecha</span>
                    )}
                  </td>
                  <td>
                    <Badge variant={VARIANTE_ESTADO[tarea.estado]}>{ETIQUETA_ESTADO[tarea.estado]}</Badge>
                  </td>
                  <td>
                    <DataTableActions>
                      {puedeAvanzar && tarea.estado === 'PENDIENTE' && (
                        <IconButton
                          size="sm"
                          label="Iniciar"
                          onClick={() => cambiarEstado(tarea.id, 'EN_PROGRESO')}
                        >
                          <PlayIcon />
                        </IconButton>
                      )}
                      {puedeAvanzar && (
                        <IconButton
                          size="sm"
                          label="Completar"
                          onClick={() => cambiarEstado(tarea.id, 'COMPLETADA')}
                        >
                          <CheckCircleIcon />
                        </IconButton>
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
                        <CancelarTareaButton
                          titulo={tarea.titulo}
                          onConfirmar={() => cambiarEstado(tarea.id, 'CANCELADA')}
                        />
                      )}
                    </DataTableActions>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}

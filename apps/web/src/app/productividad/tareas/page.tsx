'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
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
  dataTable,
} from '@/shared/ui';
import { BarChartIcon, CheckCircleIcon, CheckIcon, FolderIcon, PlayIcon } from '@/shared/lib/icons';
import { CancelarTareaButton } from './CancelarTareaButton';
import { EtiquetaChip, useEtiquetasTarea } from './etiquetas';
import { EtiquetarTareaMenu } from './EtiquetarTareaMenu';
import { GestionEtiquetasDialog } from './GestionEtiquetasDialog';
import { TareaDialog } from './TareaDialog';
import { esTareaPropia, textoRecordatorio } from './tarea-utils';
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

/** Filtro de estado (2026-11-12): por defecto, las abiertas. "Archivadas" se pide aparte a la API. */
type FiltroEstado = 'abiertas' | EstadoTarea | 'todas' | 'archivadas';
const FILTROS_ESTADO: { valor: FiltroEstado; etiqueta: string }[] = [
  { valor: 'abiertas', etiqueta: 'Abiertas' },
  { valor: 'PENDIENTE', etiqueta: 'Pendientes' },
  { valor: 'EN_PROGRESO', etiqueta: 'En progreso' },
  { valor: 'COMPLETADA', etiqueta: 'Completadas' },
  { valor: 'CANCELADA', etiqueta: 'Canceladas' },
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'archivadas', etiqueta: 'Archivadas' },
];
function cumpleEstado(tarea: Tarea, filtro: FiltroEstado): boolean {
  if (filtro === 'todas' || filtro === 'archivadas') return true;
  if (filtro === 'abiertas') return estaAbierta(tarea);
  return tarea.estado === filtro;
}

/**
 * Panel de gestión de Tareas (2026-09-22, pedido directo del cliente): qué
 * debe hacer cada agente. Desde 2026-10-07 cada Tarea lleva etiquetas de
 * color y el listado se filtra por ellas. Desde 2026-11-12: filtros de
 * estado y de persona (en la URL, se pueden compartir), cualquier usuario
 * crea Tareas propias y recordatorios con hora.
 */
export default function TareasPage() {
  // useSearchParams pide un Suspense por encima en Next 15.
  return (
    <Suspense fallback={null}>
      <TareasPanel />
    </Suspense>
  );
}

function TareasPanel() {
  const { usuario, roles } = useSession();
  const { usuarios } = useUsuarios();
  const router = useRouter();
  const pathname = usePathname();
  const parametros = useSearchParams();
  // El administrador gestiona el catálogo de etiquetas y edita o cancela cualquier Tarea; cada uno, las propias.
  const esAdmin = roles.includes('administrador');
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const filtroEstado = (FILTROS_ESTADO.find((f) => f.valor === parametros.get('estado'))?.valor ?? 'abiertas') as FiltroEstado;
  // "mias" (por defecto), "todos" o el id de un usuario.
  const filtroPersona = parametros.get('persona') ?? 'mias';
  const cambiarFiltro = (clave: 'estado' | 'persona', valor: string, porDefecto: string) => {
    const p = new URLSearchParams(parametros.toString());
    if (valor === porDefecto) p.delete(clave);
    else p.set(clave, valor);
    router.replace(p.size ? `${pathname}?${p.toString()}` : pathname, { scroll: false });
  };
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const { etiquetas, recargar: recargarEtiquetas } = useEtiquetasTarea();
  const [filtroEtiquetas, setFiltroEtiquetas] = useState<string[]>([]);
  const verArchivadas = filtroEstado === 'archivadas';

  const recargar = useCallback(() => {
    apiGet<Tarea[]>(verArchivadas ? '/tareas?archivadas=true' : '/tareas')
      .then(setTareas)
      .catch(() => setTareas([]));
  }, [verArchivadas]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  async function archivar(id: string, archivar: boolean) {
    setErrorAccion(null);
    try {
      await apiPost(`/tareas/${id}/${archivar ? 'archivar' : 'desarchivar'}`, {});
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : 'No se pudo archivar la Tarea.');
    }
    recargar();
  }

  async function archivarTerminadas(asignadoAId: string | undefined) {
    setErrorAccion(null);
    setAviso(null);
    try {
      const { archivadas } = await apiPost<{ archivadas: number }>(
        `/tareas/archivar-terminadas${asignadoAId ? `?asignadoAId=${asignadoAId}` : ''}`,
        {},
      );
      setAviso(
        archivadas === 0
          ? 'No había tareas terminadas para archivar.'
          : `Se archivaron ${archivadas} ${archivadas === 1 ? 'tarea' : 'tareas'}. Siguen en "Archivadas" y en el resumen.`,
      );
    } catch (err) {
      setErrorAccion(err instanceof Error ? err.message : 'No se pudieron archivar las tareas.');
    }
    recargar();
  }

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
  const idPersona = filtroPersona === 'mias' ? usuario?.id : filtroPersona === 'todos' ? undefined : filtroPersona;
  const dePersona = idPersona ? tareas.filter((t) => t.asignadoAId === idPersona) : tareas;
  // La cuenta de "Archivadas" solo se conoce al pedirlas; en el resto de los filtros no se muestra.
  const cantidadPorEstado = (f: FiltroEstado) =>
    f === 'archivadas' ? (verArchivadas ? dePersona.length : null) : verArchivadas ? null : dePersona.filter((t) => cumpleEstado(t, f)).length;
  const terminadasSinArchivar = verArchivadas ? 0 : dePersona.filter((t) => !estaAbierta(t)).length;
  // Archivar en lote: el administrador lo hace para la persona elegida (o todo el equipo); el resto, sobre las suyas.
  const puedeArchivarEnLote = terminadasSinArchivar > 0 && (esAdmin || idPersona === usuario?.id);
  const base = dePersona.filter((t) => cumpleEstado(t, filtroEstado));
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
        <div className={styles.headerActions}>
          {esAdmin && (
            <GestionEtiquetasDialog
              etiquetas={etiquetas}
              onCambio={() => {
                recargarEtiquetas();
                recargar();
              }}
            />
          )}
          <Button variant="ghost" asChild>
            <Link href="/productividad/tareas/resumen">
              <BarChartIcon />
              Resumen
            </Link>
          </Button>
          <TareaDialog etiquetas={etiquetas} onGuardada={recargar} modo="recordatorio" aperturaRemota="recordatorio" />
          <TareaDialog etiquetas={etiquetas} onGuardada={recargar} aperturaRemota="tarea" />
        </div>
      </div>

      <div className={styles.toolbar}>
        <label className={styles.filtroPersona}>
          <span className={styles.toolbarLabel}>De</span>
          <select value={filtroPersona} onChange={(e) => cambiarFiltro('persona', e.target.value, 'mias')}>
            <option value="mias">Mis tareas</option>
            <option value="todos">Todo el equipo</option>
            {usuarios
              .filter((u) => u.id !== usuario?.id)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombreCompleto}
                </option>
              ))}
          </select>
        </label>

        <div className={styles.filtroEstado} role="group" aria-label="Filtrar por estado">
          {FILTROS_ESTADO.map((f) => (
            <button
              key={f.valor}
              type="button"
              className={f.valor === filtroEstado ? styles.filtroEstadoActivo : undefined}
              aria-pressed={f.valor === filtroEstado}
              onClick={() => cambiarFiltro('estado', f.valor, 'abiertas')}
            >
              {f.etiqueta}
              {cantidadPorEstado(f.valor) !== null && <span className={styles.filtroCantidad}> {cantidadPorEstado(f.valor)}</span>}
            </button>
          ))}
        </div>

        {puedeArchivarEnLote && (
          <Button size="sm" variant="ghost" onClick={() => archivarTerminadas(idPersona)}>
            <FolderIcon />
            Archivar terminadas ({terminadasSinArchivar})
          </Button>
        )}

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
      {aviso && <p className={styles.avisoOk}>{aviso}</p>}

      {visibles.length === 0 ? (
        <EmptyState
          icon={CheckIcon}
          title="Sin tareas"
          description={
            filtroActivo.length > 0
              ? 'Ninguna Tarea tiene las etiquetas elegidas.'
              : verArchivadas
                ? 'No hay tareas archivadas.'
              : filtroEstado !== 'abiertas'
                ? 'No hay tareas en ese estado.'
                : filtroPersona === 'mias'
                  ? 'No tenés tareas abiertas. Creá una o anotá un recordatorio.'
                  : 'No hay tareas abiertas.'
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
              const esAsignada = tarea.asignadoAId === usuario?.id;
              const puedeAvanzar = abierta && (esAdmin || esAsignada);
              const puedeEditar = abierta && (esAdmin || esTareaPropia(tarea, usuario?.id));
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
                      !tarea.recordatorioAt && <span className={dataTable.vacio}>Sin fecha</span>
                    )}
                    {tarea.recordatorioAt && (
                      <span className={dataTable.secundario} title="Recordatorio">
                        ⏰ {textoRecordatorio(tarea.recordatorioAt)}
                      </span>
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
                      {(esAdmin || esAsignada) && (
                        <EtiquetarTareaMenu
                          tarea={tarea}
                          etiquetas={etiquetas}
                          onCambio={recargar}
                          onError={setErrorAccion}
                        />
                      )}
                      {puedeEditar && (
                        <TareaDialog tarea={tarea} etiquetas={etiquetas} onGuardada={recargar} />
                      )}
                      {!abierta && !tarea.archivadaAt && (esAdmin || esAsignada) && (
                        <IconButton size="sm" label="Archivar" onClick={() => archivar(tarea.id, true)}>
                          <FolderIcon />
                        </IconButton>
                      )}
                      {tarea.archivadaAt && (esAdmin || esAsignada) && (
                        <Button size="sm" variant="ghost" onClick={() => archivar(tarea.id, false)}>
                          Desarchivar
                        </Button>
                      )}
                      {puedeEditar && (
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

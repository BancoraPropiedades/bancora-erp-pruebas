'use client';

import clsx from 'clsx';
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { EstadoEventoAgendaCambiable, EstadoTarea, EventoAgenda, ResultadoSincronizacionGoogle, Tarea } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { Badge, Button, DataTable, dataTable, DataTableActions, EmptyState, IconButton, Switch } from '@/shared/ui';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from '@/shared/lib/icons';
import { CalendarioMes } from './CalendarioMes';
import { CalendarioSemana } from './CalendarioSemana';
import { DetalleEventoDialog } from './DetalleEventoDialog';
import { DetalleTareaDialog } from './DetalleTareaDialog';
import { NuevoEventoButton } from './NuevoEventoButton';
import { formatHora, hoyArgentina, partesArgentina, sumarDias, sumarMeses, tituloMes, tituloSemana, valorDatetimeLocal } from './calendario-utils';
import { tareasPorDia } from './TareaChip';
import { TareaDialog } from '../tareas/TareaDialog';
import { ETIQUETA_ESTADO, esVigente, seVeEnCalendario, VARIANTE_ESTADO } from './estados';
import prodStyles from '../productividad.module.css';
import styles from './agenda.module.css';

type Vista = 'lista' | 'semana' | 'mes';
const VISTAS: { key: Vista; label: string }[] = [
  { key: 'lista', label: 'Lista' },
  { key: 'semana', label: 'Semana' },
  { key: 'mes', label: 'Mes' },
];
const CLAVE_VISTA = 'bancora.agenda.vista';
const REFRESCO_MS = 2 * 60_000;

const LEYENDA = [
  { codigo: 'visita', etiqueta: 'Visita' },
  { codigo: 'firma', etiqueta: 'Firma' },
  { codigo: 'llamado', etiqueta: 'Llamado' },
  { codigo: 'vencimiento', etiqueta: 'Vencimiento' },
  { codigo: 'reunion', etiqueta: 'Reunión' },
];

function leerVistaGuardada(): Vista {
  try {
    const guardada = localStorage.getItem(CLAVE_VISTA);
    if (guardada === 'lista' || guardada === 'semana' || guardada === 'mes') return guardada;
  } catch {
    // Almacenamiento bloqueado (modo privado, etc.) — se usa la vista por defecto.
  }
  return 'mes';
}

/** Agrupa por día civil de Argentina (no por fecha UTC: un evento a las 22 h no debe caer al día siguiente). */
function agruparPorDia(eventos: EventoAgenda[]): { dia: string; eventos: EventoAgenda[] }[] {
  const grupos = new Map<string, EventoAgenda[]>();
  for (const evento of eventos) {
    const { dia } = partesArgentina(evento.fechaHora);
    if (!grupos.has(dia)) grupos.set(dia, []);
    grupos.get(dia)!.push(evento);
  }
  return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([dia, eventos]) => ({ dia, eventos }));
}

/**
 * Agenda de eventos (docs/01_5_DOMAIN_MODEL.md §3): visitas, firmas,
 * llamados, vencimientos y reuniones — vista general del equipo o personal.
 * Tres vistas (2026-09-22, pedido del cliente): Lista (libro de registro
 * por día), Semana (grilla por hora estilo Google Calendar) y Mes.
 * Al abrirse trae los cambios del Google Calendar del usuario
 * (sincronización en doble sentido) y se refresca cada 2 minutos.
 */
export default function AgendaPage() {
  const { usuario, roles } = useSession();
  const esAdmin = roles.includes('administrador');
  const [eventos, setEventos] = useState<EventoAgenda[] | null>(null);
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [tareaSeleccionada, setTareaSeleccionada] = useState<Tarea | null>(null);
  const [soloMia, setSoloMia] = useState(true);
  const [vista, setVista] = useState<Vista>('mes');
  const [diaFoco, setDiaFoco] = useState(hoyArgentina());
  const [seleccionado, setSeleccionado] = useState<EventoAgenda | null>(null);
  const [nuevoEn, setNuevoEn] = useState<string | null>(null);
  const [sync, setSync] = useState<{ estado: 'idle' | 'sincronizando' | 'error'; resultado: ResultadoSincronizacionGoogle | null }>({
    estado: 'idle',
    resultado: null,
  });

  useEffect(() => setVista(leerVistaGuardada()), []);

  const cambiarVista = (nueva: Vista) => {
    setVista(nueva);
    try {
      localStorage.setItem(CLAVE_VISTA, nueva);
    } catch {
      // Sin almacenamiento, la vista simplemente no se recuerda.
    }
  };

  const recargar = useCallback(() => {
    apiGet<EventoAgenda[]>('/eventos-agenda')
      .then(setEventos)
      .catch(() => setEventos([]));
    // Tareas con vencimiento también se ven en el calendario (2026-09-24).
    apiGet<Tarea[]>('/tareas')
      .then(setTareas)
      .catch(() => setTareas([]));
  }, []);

  const sincronizarGoogle = useCallback(async () => {
    setSync((s) => ({ ...s, estado: 'sincronizando' }));
    try {
      const resultado = await apiPost<ResultadoSincronizacionGoogle>('/eventos-agenda/sincronizar-google', {});
      setSync({ estado: 'idle', resultado });
    } catch {
      setSync((s) => ({ ...s, estado: 'error' }));
    }
    recargar();
  }, [recargar]);

  useEffect(() => {
    recargar();
    void sincronizarGoogle();
    const timer = setInterval(() => void sincronizarGoogle(), REFRESCO_MS);
    return () => clearInterval(timer);
  }, [recargar, sincronizarGoogle]);

  async function marcar(id: string, estado: EstadoEventoAgendaCambiable) {
    await apiPatch(`/eventos-agenda/${id}/estado`, { estado });
    recargar();
  }

  async function reprogramar(id: string, fechaHoraLocal: string) {
    await apiPost(`/eventos-agenda/${id}/reprogramar`, { nuevaFechaHora: new Date(fechaHoraLocal).toISOString() });
    recargar();
  }

  async function cambiarEstadoTarea(id: string, estado: EstadoTarea) {
    await apiPatch(`/tareas/${id}/estado`, { estado });
    recargar();
  }

  function mover(direccion: -1 | 1) {
    setDiaFoco((d) => (vista === 'mes' ? sumarMeses(d, direccion) : sumarDias(d, 7 * direccion)));
  }

  if (eventos === null) return null;

  const propios = soloMia && usuario ? eventos.filter((e) => e.agenteAsignadoId === usuario.id) : eventos;
  // Igual que Google: el calendario oculta lo cancelado; lo realizado/no realizado queda atenuado en verde/rojo.
  const enCalendario = propios.filter((e) => seVeEnCalendario(e.estado));
  const grupos = agruparPorDia(propios.filter((e) => esVigente(e.estado)));
  // Mismo criterio que los eventos: las canceladas no se dibujan.
  const tareasEnCalendario = tareasPorDia(
    tareas.filter((t) => t.estado !== 'CANCELADA' && (!soloMia || !usuario || t.asignadoAId === usuario.id)),
  );

  return (
    <div>
      <div className={prodStyles.header}>
        <div>
          <h1>Agenda</h1>
          <p className={prodStyles.subtitle}>Visitas, firmas, llamados, vencimientos y reuniones — general y por agente.</p>
        </div>
        <div className={prodStyles.headerActions}>
          <TareaDialog etiquetas={[]} onGuardada={recargar} modo="recordatorio" />
          <NuevoEventoButton onCreado={recargar} aperturaRemota="evento" />
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          {vista !== 'lista' && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setDiaFoco(hoyArgentina())}>
                Hoy
              </Button>
              <IconButton label="Anterior" onClick={() => mover(-1)}>
                <ChevronLeftIcon />
              </IconButton>
              <IconButton label="Siguiente" onClick={() => mover(1)}>
                <ChevronRightIcon />
              </IconButton>
              <span className={styles.periodo}>{vista === 'mes' ? tituloMes(diaFoco) : tituloSemana(diaFoco)}</span>
            </>
          )}
          <label className={prodStyles.toggleRow} style={{ margin: 0 }}>
            <Switch checked={soloMia} onCheckedChange={setSoloMia} />
            Solo mi agenda
          </label>
        </div>
        <div className={styles.toolbarGroup}>
          <span className={styles.syncInfo}>
            {sync.estado === 'sincronizando'
              ? 'Sincronizando con Google…'
              : sync.estado === 'error'
                ? 'No se pudo sincronizar con Google'
                : sync.resultado?.conectado
                  ? `Google Calendar al día · ${formatHora(partesArgentina(sync.resultado.ultimaSincronizacion ?? new Date()).minutos)}`
                  : sync.resultado
                    ? 'Google Calendar sin conectar'
                    : ''}
            {sync.resultado?.conectado && (
              <Button size="sm" variant="ghost" disabled={sync.estado === 'sincronizando'} onClick={() => void sincronizarGoogle()}>
                Sincronizar
              </Button>
            )}
          </span>
          <div className={styles.segmented} role="group" aria-label="Vista de la agenda">
            {VISTAS.map((v) => (
              <button key={v.key} type="button" aria-pressed={vista === v.key} onClick={() => cambiarVista(v.key)}>
                {v.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {vista === 'mes' && (
        <CalendarioMes
          dia={diaFoco}
          eventos={enCalendario}
          tareas={tareasEnCalendario}
          onTareaClick={setTareaSeleccionada}
          onEventoClick={setSeleccionado}
          onDiaClick={(d) => {
            setDiaFoco(d);
            cambiarVista('semana');
          }}
          onHuecoClick={(d, minutos) => setNuevoEn(valorDatetimeLocal(d, minutos))}
        />
      )}

      {vista === 'semana' && (
        <CalendarioSemana
          dia={diaFoco}
          eventos={enCalendario}
          tareas={tareasEnCalendario}
          onTareaClick={setTareaSeleccionada}
          onEventoClick={setSeleccionado}
          onHuecoClick={(d, minutos) => setNuevoEn(valorDatetimeLocal(d, minutos))}
        />
      )}

      {vista !== 'lista' && (
        <div className={styles.leyenda}>
          {LEYENDA.map((t) => (
            <span key={t.codigo} className={clsx(styles.leyendaItem, styles[`tipo_${t.codigo}`])}>
              <span className={styles.leyendaPunto} />
              {t.etiqueta}
            </span>
          ))}
          <span className={styles.leyendaItem}>
            <span className={clsx(styles.leyendaPunto, styles.leyendaTarea)} />
            Tarea
          </span>
          <span className={styles.leyendaSeparador} />
          <span className={clsx(styles.leyendaItem, styles.tipo_otro)}>
            <span className={clsx(styles.leyendaPunto, styles.estado_TENTATIVO)} />
            Tentativo
          </span>
          <span className={clsx(styles.leyendaItem, styles.estado_REALIZADO)}>
            <span className={styles.leyendaPunto} />✓ Realizado
          </span>
          <span className={clsx(styles.leyendaItem, styles.estado_NO_REALIZADO)}>
            <span className={styles.leyendaPunto} />✗ No realizado
          </span>
        </div>
      )}

      {vista === 'lista' &&
        (grupos.length === 0 ? (
          <EmptyState
            icon={CalendarIcon}
            title="Sin eventos vigentes"
            description={soloMia ? 'No tenés eventos propios confirmados o tentativos.' : 'Todavía no se cargó ningún Evento de Agenda.'}
          />
        ) : (
          grupos.map(({ dia, eventos: eventosDelDia }) => (
            <div key={dia} className={prodStyles.dayGroup}>
              <h3 className={prodStyles.dayHeading}>{formatFechaHora(`${dia}T12:00:00-03:00`).split(',')[0]}</h3>
              {/* Mismo colgroup en todos los días: las columnas quedan alineadas entre tablas y no se corren según el contenido.
                  Era una tabla con el estilo viejo (".ledger") que se borró en la migración a DataTable (PR #16): quedaba sin tarjeta. */}
              <DataTable minWidth={820} className={styles.tablaLista} aria-label={`Eventos del ${dia}`}>
                  <colgroup>
                    <col style={{ width: '4.5rem' }} />
                    <col style={{ width: '8rem' }} />
                    <col />
                    <col style={{ width: '8rem' }} />
                    <col style={{ width: '19rem' }} />
                  </colgroup>
                  <tbody>
                    {eventosDelDia.map((evento) => (
                      <tr key={evento.id}>
                        <td className={prodStyles.tnum}>{formatHora(partesArgentina(evento.fechaHora).minutos)}</td>
                        <td>
                          <Badge variant="neutral">{evento.tipoEvento.etiqueta}</Badge>
                        </td>
                        <td>
                          <div className={styles.celdaRecortada} title={evento.titulo}>
                            {evento.titulo}
                          </div>
                          <div className={clsx(dataTable.secundario, styles.celdaRecortada)}>
                            {evento.agenteAsignado.nombreCompleto}
                            {evento.contacto ? ` · ${evento.contacto.nombreCompleto}` : ''}
                            {evento.propiedad ? ` · ${evento.propiedad.direccionCalle} ${evento.propiedad.direccionAltura}` : ''}
                            {evento.origenGoogle ? ' · desde Google' : ''}
                          </div>
                        </td>
                        <td>
                          <Badge variant={VARIANTE_ESTADO[evento.estado]}>{ETIQUETA_ESTADO[evento.estado]}</Badge>
                        </td>
                        <td>
                          <DataTableActions>
                            <Button size="sm" variant="ghost" onClick={() => marcar(evento.id, 'REALIZADO')}>
                              Realizado
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => marcar(evento.id, 'NO_REALIZADO')}>
                              No realizado
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setSeleccionado(evento)}>
                              Más…
                            </Button>
                          </DataTableActions>
                        </td>
                      </tr>
                    ))}
                  </tbody>
              </DataTable>
            </div>
          ))
        ))}

      <DetalleTareaDialog
        tarea={tareaSeleccionada}
        puedeAvanzar={esAdmin || tareaSeleccionada?.asignadoAId === usuario?.id}
        onClose={() => setTareaSeleccionada(null)}
        onCambiarEstado={cambiarEstadoTarea}
      />

      <DetalleEventoDialog evento={seleccionado} onClose={() => setSeleccionado(null)} onCambiarEstado={marcar} onReprogramar={reprogramar} />

      <NuevoEventoButton
        open={nuevoEn !== null}
        onOpenChange={(abierto) => !abierto && setNuevoEn(null)}
        fechaHoraInicial={nuevoEn ?? undefined}
        onCreado={recargar}
      />
    </div>
  );
}

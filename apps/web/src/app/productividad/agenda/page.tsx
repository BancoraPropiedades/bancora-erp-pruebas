'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPatch, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { EventoAgenda } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { Badge, Button, EmptyState, Switch } from '@/shared/ui';
import { CalendarIcon } from '@/shared/lib/icons';
import { NuevoEventoButton } from './NuevoEventoButton';
import styles from '../productividad.module.css';

const ETIQUETA_ESTADO: Record<EventoAgenda['estado'], string> = {
  PLANIFICADO: 'Planificado',
  REALIZADO: 'Realizado',
  NO_REALIZADO: 'No realizado',
  REPROGRAMADO: 'Reprogramado',
};
const VARIANTE_ESTADO: Record<EventoAgenda['estado'], 'neutral' | 'info' | 'success' | 'danger'> = {
  PLANIFICADO: 'info',
  REALIZADO: 'success',
  NO_REALIZADO: 'danger',
  REPROGRAMADO: 'neutral',
};

function agruparPorDia(eventos: EventoAgenda[]): { dia: string; eventos: EventoAgenda[] }[] {
  const grupos = new Map<string, EventoAgenda[]>();
  for (const evento of eventos) {
    const dia = evento.fechaHora.slice(0, 10);
    if (!grupos.has(dia)) grupos.set(dia, []);
    grupos.get(dia)!.push(evento);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dia, eventos]) => ({ dia, eventos }));
}

/**
 * Agenda de eventos (docs/01_5_DOMAIN_MODEL.md §3): visitas, firmas,
 * llamados, vencimientos y reuniones — vista general del equipo o personal
 * (toggle vía `useSession()`, mismo patrón que `MisPendientes.tsx`).
 * Formato ledger agrupado por día en vez de un grid de calendario — más
 * acorde a la identidad "Paper+Ink" y sin el esfuerzo de UI de un widget
 * de calendario que nadie pidió todavía.
 */
export default function AgendaPage() {
  const { usuario } = useSession();
  const [eventos, setEventos] = useState<EventoAgenda[] | null>(null);
  const [soloMia, setSoloMia] = useState(true);
  const [reprogramando, setReprogramando] = useState<string | null>(null);
  const [nuevaFechaHora, setNuevaFechaHora] = useState('');

  const recargar = useCallback(() => {
    apiGet<EventoAgenda[]>('/eventos-agenda')
      .then(setEventos)
      .catch(() => setEventos([]));
  }, []);

  useEffect(() => {
    recargar();
  }, [recargar]);

  async function marcar(id: string, estado: 'REALIZADO' | 'NO_REALIZADO') {
    await apiPatch(`/eventos-agenda/${id}/estado`, { estado });
    recargar();
  }

  async function confirmarReprogramar(id: string) {
    if (!nuevaFechaHora) return;
    await apiPost(`/eventos-agenda/${id}/reprogramar`, { nuevaFechaHora: new Date(nuevaFechaHora).toISOString() });
    setReprogramando(null);
    setNuevaFechaHora('');
    recargar();
  }

  if (eventos === null) return null;

  const visibles = (soloMia && usuario ? eventos.filter((e) => e.agenteAsignadoId === usuario.id) : eventos).filter(
    (e) => e.estado === 'PLANIFICADO',
  );
  const grupos = agruparPorDia(visibles);

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Agenda</h1>
          <p className={styles.subtitle}>Visitas, firmas, llamados, vencimientos y reuniones — general y por agente.</p>
        </div>
        <NuevoEventoButton onCreado={recargar} />
      </div>

      <label className={styles.toggleRow}>
        <Switch checked={soloMia} onCheckedChange={setSoloMia} />
        Solo mi agenda
      </label>

      {grupos.length === 0 ? (
        <EmptyState
          icon={CalendarIcon}
          title="Sin eventos planificados"
          description={soloMia ? 'No tenés eventos propios por venir.' : 'Todavía no se cargó ningún Evento de Agenda.'}
        />
      ) : (
        grupos.map(({ dia, eventos: eventosDelDia }) => (
          <div key={dia} className={styles.dayGroup}>
            <h3 className={styles.dayHeading}>{formatFechaHora(`${dia}T00:00:00`).split(',')[0]}</h3>
            <div className={styles.ledger}>
              <table className={styles.table}>
                <tbody>
                  {eventosDelDia.map((evento) => (
                    <tr key={evento.id}>
                      <td className={styles.tnum}>{formatFechaHora(evento.fechaHora).split(', ')[1]}</td>
                      <td>
                        <Badge variant="neutral">{evento.tipoEvento.etiqueta}</Badge>
                      </td>
                      <td>
                        <div>{evento.titulo}</div>
                        <div className={styles.rowMetaSmall}>
                          {evento.agenteAsignado.nombreCompleto}
                          {evento.contacto ? ` · ${evento.contacto.nombreCompleto}` : ''}
                          {evento.propiedad ? ` · ${evento.propiedad.direccionCalle} ${evento.propiedad.direccionAltura}` : ''}
                        </div>
                      </td>
                      <td>
                        <Badge variant={VARIANTE_ESTADO[evento.estado]}>{ETIQUETA_ESTADO[evento.estado]}</Badge>
                      </td>
                      <td>
                        {reprogramando === evento.id ? (
                          <div className={styles.rowActions}>
                            <input
                              type="datetime-local"
                              value={nuevaFechaHora}
                              onChange={(e) => setNuevaFechaHora(e.target.value)}
                            />
                            <Button size="sm" variant="primary" onClick={() => confirmarReprogramar(evento.id)}>
                              Confirmar
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setReprogramando(null)}>
                              Cancelar
                            </Button>
                          </div>
                        ) : (
                          <div className={styles.rowActions}>
                            <Button size="sm" variant="ghost" onClick={() => marcar(evento.id, 'REALIZADO')}>
                              Realizado
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => marcar(evento.id, 'NO_REALIZADO')}>
                              No realizado
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setReprogramando(evento.id)}>
                              Reprogramar
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

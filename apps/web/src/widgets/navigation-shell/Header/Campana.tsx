'use client';

import clsx from 'clsx';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { BellIcon } from '@/shared/lib/icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  IconButton,
} from '@/shared/ui';
import styles from './Campana.module.css';

type TipoNotificacion =
  | 'TAREA_VENCIDA'
  | 'TAREA_HOY'
  | 'RECORDATORIO'
  | 'EVENTO_HOY'
  | 'TAREA_ASIGNADA'
  | 'CONSULTA_ASIGNADA'
  | 'CUMPLEANOS'
  | 'COBROS_VENCIDOS'
  | 'AUMENTOS_ALQUILER'
  | 'WEB_DIFERENCIAS';

interface Notificacion {
  id: string;
  tipo: TipoNotificacion;
  titulo: string;
  detalle: string;
  href: string;
  nueva: boolean;
}

const ICONO: Record<TipoNotificacion, string> = {
  RECORDATORIO: '⏰',
  EVENTO_HOY: '📅',
  TAREA_VENCIDA: '⚠️',
  TAREA_HOY: '✔️',
  TAREA_ASIGNADA: '📥',
  CONSULTA_ASIGNADA: '👤',
  CUMPLEANOS: '🎂',
  COBROS_VENCIDOS: '💸',
  AUMENTOS_ALQUILER: '📈',
  WEB_DIFERENCIAS: '🌐',
};

const REFRESCO_MS = 2 * 60_000;

/**
 * Campana de notificaciones (2026-11-17, punto 2.4 del plan de mejoras):
 * tareas vencidas o de hoy, recordatorios y eventos del día, y lo que otra
 * persona te asignó. El número cuenta lo nuevo desde la última vez que se
 * abrió; al abrirla se marca todo como visto (lo nuevo sigue resaltado
 * mientras está abierta). Se actualiza cada 2 minutos y al volver a la pestaña.
 */
export function Campana() {
  const router = useRouter();
  const { usuario } = useSession();
  const [items, setItems] = useState<Notificacion[] | null>(null);
  const [noVistas, setNoVistas] = useState(0);
  const abierta = useRef(false);

  const recargar = useCallback(() => {
    if (!usuario) return;
    apiGet<{ noVistas: number; items: Notificacion[] }>('/notificaciones')
      .then((r) => {
        // Con la campana abierta no se pisa la lista que se está leyendo.
        if (abierta.current) return;
        setItems(r.items);
        setNoVistas(r.noVistas);
      })
      .catch(() => undefined);
  }, [usuario]);

  useEffect(() => {
    recargar();
    const timer = setInterval(recargar, REFRESCO_MS);
    const alVolver = () => document.visibilityState === 'visible' && recargar();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [recargar]);

  function alCambiar(abrir: boolean) {
    abierta.current = abrir;
    if (abrir) {
      if (noVistas > 0) {
        setNoVistas(0);
        void apiPost('/notificaciones/vistas', {}).catch(() => undefined);
      }
    } else {
      recargar();
    }
  }

  if (!usuario) return null;

  return (
    <DropdownMenu onOpenChange={alCambiar}>
      <DropdownMenuTrigger asChild>
        <IconButton
          label={noVistas > 0 ? `Notificaciones: ${noVistas} nuevas` : 'Notificaciones'}
          className={styles.boton}
        >
          <BellIcon />
          {noVistas > 0 && (
            <span className={styles.contador}>{noVistas > 9 ? '9+' : noVistas}</span>
          )}
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent wide align="end" className={styles.panel}>
        <DropdownMenuLabel>Notificaciones</DropdownMenuLabel>
        {items === null ? (
          <p className={styles.vacio}>Cargando…</p>
        ) : items.length === 0 ? (
          <p className={styles.vacio}>
            Nada pendiente. Acá aparecen tus tareas vencidas, los recordatorios y eventos de hoy y
            lo que te asignen.
          </p>
        ) : (
          <div className={styles.lista}>
            {items.map((n) => (
              <DropdownMenuItem
                key={n.id}
                className={clsx(styles.item, n.nueva && styles.nueva)}
                onClick={() => router.push(n.href)}
              >
                <span className={styles.icono} aria-hidden>
                  {ICONO[n.tipo]}
                </span>
                <span className={styles.texto}>
                  <span className={styles.titulo}>{n.titulo}</span>
                  <span className={styles.detalle}>{n.detalle}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

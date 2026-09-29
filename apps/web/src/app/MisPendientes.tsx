'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import type { Lead, Tarea } from '@/shared/lib/api/types';
import { formatFecha } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { Badge, EmptyState } from '@/shared/ui';
import { UserCheckIcon } from '@/shared/lib/icons';
import styles from './page.module.css';

const ESTADOS_LEAD_ABIERTOS_EXCLUIDOS = new Set(['convertido', 'perdido', 'pausado']);

/**
 * Leads asignados (`Lead.agenteAsignadoId`) llegan como prop desde el
 * Server Component padre (mismo fetch público que alimenta "Requiere
 * atención"). Tareas (2026-09-22, `/tareas` requiere sesión) se resuelven
 * acá mismo, client-side, filtrando por `usuario.id` — mismo motivo que
 * `useUsuarios.ts`: un Server Component no tiene la cookie `HttpOnly`.
 */
export function MisPendientes({ leads }: { leads: Lead[] }) {
  const { usuario } = useSession();
  const [tareas, setTareas] = useState<Tarea[]>([]);

  useEffect(() => {
    if (!usuario) return;
    apiGet<Tarea[]>(`/tareas?asignadoAId=${usuario.id}`)
      .then(setTareas)
      .catch(() => setTareas([]));
  }, [usuario]);

  const misLeads = usuario
    ? leads
        .filter((lead) => lead.agenteAsignadoId === usuario.id && !ESTADOS_LEAD_ABIERTOS_EXCLUIDOS.has(lead.estado.codigo))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    : [];
  const misTareasAbiertas = tareas.filter((t) => t.estado === 'PENDIENTE' || t.estado === 'EN_PROGRESO');

  if (misLeads.length === 0 && misTareasAbiertas.length === 0) {
    return (
      <EmptyState
        icon={UserCheckIcon}
        title="Sin pendientes asignados"
        description="No tenés Leads ni Tareas propias en curso en este momento."
      />
    );
  }

  return (
    <ul className={styles.list}>
      {misTareasAbiertas.length > 0 && (
        <li className={styles.row}>
          <Link href="/productividad/tareas" className={styles.rowTitle}>
            {misTareasAbiertas.length} {misTareasAbiertas.length === 1 ? 'Tarea propia' : 'Tareas propias'}
          </Link>
          <span className={styles.rowMeta}>en curso</span>
        </li>
      )}
      {misLeads.map((lead) => (
        <li key={lead.id} className={styles.row}>
          <Link href={`/comercial/leads/${lead.id}`} className={styles.rowTitle}>
            {lead.contacto?.nombreCompleto ?? 'Contacto'}
          </Link>
          <span className={styles.rowMeta}>
            <Badge variant={varianteEstado(lead.estado.codigo)}>{lead.estado.etiqueta}</Badge>
            <span>desde {formatFecha(lead.createdAt)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

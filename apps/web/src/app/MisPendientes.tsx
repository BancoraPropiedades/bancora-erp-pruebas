'use client';

import Link from 'next/link';
import { useSession } from '@/shared/lib/api/session';
import type { Lead } from '@/shared/lib/api/types';
import { formatFecha } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { Badge, EmptyState } from '@/shared/ui';
import { UserCheckIcon } from '@/shared/lib/icons';
import styles from './page.module.css';

const ESTADOS_LEAD_ABIERTOS_EXCLUIDOS = new Set(['convertido', 'perdido', 'pausado']);

/**
 * Único dominio con un campo de "asignación a un usuario" ya modelado
 * (`Lead.agenteAsignadoId`) — Consultas/Ofertas no tienen responsable
 * individual todavía, así que "Mis pendientes" se arma solo con esto en
 * vez de inventar un sistema de tareas (Punto 7 de la consigna).
 *
 * Recibe `leads` ya cargados por el Server Component padre (mismo fetch
 * público que alimenta "Requiere atención") y filtra en el cliente por el
 * usuario de la sesión — así no hace un segundo pedido a la API solo para
 * repetir la misma lista.
 */
export function MisPendientes({ leads }: { leads: Lead[] }) {
  const { usuario } = useSession();

  const misLeads = usuario
    ? leads
        .filter((lead) => lead.agenteAsignadoId === usuario.id && !ESTADOS_LEAD_ABIERTOS_EXCLUIDOS.has(lead.estado.codigo))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    : [];

  if (misLeads.length === 0) {
    return (
      <EmptyState
        icon={UserCheckIcon}
        title="Sin pendientes asignados"
        description="No tenés Leads propios en curso en este momento."
      />
    );
  }

  return (
    <ul className={styles.list}>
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

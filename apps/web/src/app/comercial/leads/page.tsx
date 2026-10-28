import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Lead } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatFecha } from '@/shared/lib/format';
import { Badge, DataTable, dataTable } from '@/shared/ui';
import { AgenteAsignadoLabel } from './[id]/AgenteAsignadoLabel';
import { NuevoLeadButton } from './NuevoLeadButton';
import styles from './leads.module.css';

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ estadoCodigo?: string; sinAgente?: string }>;
}) {
  const { estadoCodigo, sinAgente } = await searchParams;
  const params = new URLSearchParams();
  if (estadoCodigo) params.set('estadoCodigo', estadoCodigo);
  if (sinAgente === 'true') params.set('sinAgente', 'true');
  const leads = await apiGetServidor<Lead[]>(`/leads${params.size ? `?${params.toString()}` : ''}`);

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Leads</h1>
          <p className={styles.subtitle}>Oportunidades comerciales — un Contacto puede tener varios Leads a la vez.</p>
        </div>
        <NuevoLeadButton />
      </div>

      <div className={styles.filtros}>
        <Link href="/comercial/leads" className={sinAgente === 'true' ? undefined : styles.filtroActivo}>
          Todos
        </Link>
        <Link href="/comercial/leads?sinAgente=true" className={sinAgente === 'true' ? styles.filtroActivo : undefined}>
          Sin agente
        </Link>
      </div>

      <DataTable minWidth={860}>
        <colgroup>
          <col />
          <col style={{ width: '15%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '13%' }} />
        </colgroup>
        <thead>
          <tr>
            <th>Contacto</th>
            <th>Agente</th>
            <th>Origen</th>
            <th>Estado</th>
            <th>Prioridad</th>
            <th>Creado</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <tr key={lead.id}>
              <td>
                <Link href={`/comercial/leads/${lead.id}`}>{lead.contacto?.nombreCompleto ?? '—'}</Link>
                {lead.descripcion && <span className={`${dataTable.secundario} ${styles.resumen}`}>{lead.descripcion}</span>}
              </td>
              <td className={lead.agenteAsignadoId ? undefined : styles.sinAgente}>
                <AgenteAsignadoLabel usuarioId={lead.agenteAsignadoId} />
              </td>
              <td>{lead.origen.etiqueta}</td>
              <td>
                <Badge variant={varianteEstado(lead.estado.codigo)}>{lead.estado.etiqueta}</Badge>
              </td>
              <td>{lead.prioridad?.etiqueta ?? '—'}</td>
              <td>{formatFecha(lead.createdAt)}</td>
            </tr>
          ))}
          {leads.length === 0 && (
            <tr>
              <td colSpan={6} className={styles.empty}>
                Sin Leads para este filtro.
              </td>
            </tr>
          )}
        </tbody>
      </DataTable>
    </div>
  );
}

export const dynamic = 'force-dynamic';

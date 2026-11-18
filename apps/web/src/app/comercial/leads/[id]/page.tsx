import { AnotarReciente } from '@/features/recientes/AnotarReciente';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta, Lead } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatDia, formatFecha, formatMonto } from '@/shared/lib/format';
import { Badge, Card } from '@/shared/ui';
import { AgenteAsignadoLabel } from './AgenteAsignadoLabel';
import { DescripcionLead } from './DescripcionLead';
import { InteraccionesContacto } from '@/features/interacciones/InteraccionesContacto';
import { LeadActions } from './LeadActions';
import styles from './lead-detail.module.css';

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let lead: Lead;
  try {
    lead = await apiGetServidor<Lead>(`/leads/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  // `usuarios` ya no se resuelve acá (Server Component): `GET /usuarios`
  // dejó de ser público (feat/auth-mvp, Fase 10) y la cookie `HttpOnly` de
  // sesión solo la adjunta el navegador — `AgenteAsignadoLabel`/`LeadActions`
  // lo resuelven ellos mismos del lado del cliente (`useUsuarios()`).
  const consultas = await apiGetServidor<Consulta[]>(`/consultas?leadId=${id}`);

  return (
    <div>
      <AnotarReciente href={`/comercial/leads/${id}`} titulo={`Lead · ${lead.contacto?.nombreCompleto ?? 'sin contacto'}`} tipo="lead" />
      <p className={styles.breadcrumb}>
        <Link href="/comercial/leads">← Leads</Link>
      </p>
      <div className={styles.header}>
        <div>
          <h1>{lead.contacto?.nombreCompleto ?? 'Lead'}</h1>
          <p className={styles.subtitle}>
            <Link href={`/comercial/contactos/${lead.contactoId}`}>Ver Contacto</Link> · Origen: {lead.origen.etiqueta}
          </p>
        </div>
        <Badge variant={varianteEstado(lead.estado.codigo)}>{lead.estado.etiqueta}</Badge>
      </div>

      <DescripcionLead lead={lead} />

      <div className={styles.grid}>
        <Card title="Datos del Lead">
          <dl className={styles.dl}>
            <dt>Prioridad</dt>
            <dd>{lead.prioridad?.etiqueta ?? '—'}</dd>
            <dt>Agente asignado</dt>
            <dd>
              <AgenteAsignadoLabel usuarioId={lead.agenteAsignadoId} />
            </dd>
            <dt>Creado</dt>
            <dd>{formatFecha(lead.createdAt)}</dd>
            {lead.motivoPerdida && (
              <>
                <dt>Motivo de pérdida</dt>
                <dd>{lead.motivoPerdida.etiqueta}</dd>
              </>
            )}
            {lead.cerradoAt && (
              <>
                <dt>Cerrado</dt>
                <dd>{formatFecha(lead.cerradoAt)}</dd>
              </>
            )}
          </dl>
        </Card>

        <LeadActions lead={lead} />
      </div>

      <div className={styles.interacciones}>
        <InteraccionesContacto contactoId={lead.contactoId} leadFijo={lead.id} />
      </div>

      <Card title={`Consultas de este Lead (${consultas.length})`} className={styles.consultas}>
        <ul className={styles.list}>
          {consultas.map((consulta) => (
            <li key={consulta.id} className={styles.row}>
              <Link href={`/comercial/contactos/${consulta.contactoId}`} className={styles.rowTitle}>
                {consulta.operacionBuscada?.etiqueta ?? 'Consulta'} — {consulta.ubicacionBuscada ?? 'sin ubicación'}
              </Link>
              <span className={styles.rowMeta}>
                <Badge variant={varianteEstado(consulta.estado.codigo)}>{consulta.estado.etiqueta}</Badge>
                <span>{formatMonto(consulta.presupuestoMonto, consulta.presupuestoMoneda?.codigo)}</span>
                <span>{formatDia(consulta.fecha)}</span>
              </span>
            </li>
          ))}
          {consultas.length === 0 && <li className={styles.empty}>Sin Consultas asociadas todavía.</li>}
        </ul>
      </Card>
    </div>
  );
}

export const dynamic = 'force-dynamic';

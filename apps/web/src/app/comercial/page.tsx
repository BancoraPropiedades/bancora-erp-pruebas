import Link from 'next/link';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta, Contacto, Lead } from '@/shared/lib/api/types';
import { formatDia, formatFecha } from '@/shared/lib/format';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { Badge, Card, Stat, StatStrip } from '@/shared/ui';
import styles from './dashboard.module.css';

const ESTADOS_CERRADOS = new Set(['convertido', 'perdido']);

export default async function ComercialPage() {
  const [leads, consultas, contactosRecientes, { total: totalContactos }] = await Promise.all([
    apiGetServidor<Lead[]>('/leads'),
    apiGetServidor<Consulta[]>('/consultas'),
    apiGetServidor<Contacto[]>('/contactos?orden=recientes&porPagina=8'),
    apiGetServidor<{ total: number }>('/contactos/total'),
  ]);

  const leadsActivos = leads.filter((lead) => !ESTADOS_CERRADOS.has(lead.estado.codigo) && lead.estado.codigo !== 'pausado');
  const leadsPausados = leads.filter((lead) => lead.estado.codigo === 'pausado');
  const consultasSinLead = consultas.filter((consulta) => !consulta.leadId);

  return (
    <div>
      <h1>Panel Comercial</h1>
      <p className={styles.subtitle}>Contactos, Leads, Consultas y Conversaciones — CRM (docs/00_PROJECT_VISION.md, módulo 14).</p>

      <StatStrip>
        <Stat value={totalContactos} label="Contactos" />
        <Stat value={leadsActivos.length} label="Leads activos" />
        <Stat value={leadsPausados.length} label="Leads pausados" />
        <Stat value={consultas.length} label="Consultas totales" />
        <Stat value={consultasSinLead.length} label="Consultas sin Lead" />
      </StatStrip>

      <div className={styles.columns}>
        <Card title="Contactos recientes">
          <ul className={styles.list}>
            {contactosRecientes.slice(0, 8).map((contacto) => (
              <li key={contacto.id} className={styles.row}>
                <Link href={`/comercial/contactos/${contacto.id}`} className={styles.rowTitle}>
                  {contacto.nombreCompleto}
                </Link>
                <span className={styles.rowMeta}>
                  <span>{contacto.telefono ?? contacto.email ?? '—'}</span>
                </span>
              </li>
            ))}
            {contactosRecientes.length === 0 && <li className={styles.empty}>Sin Contactos todavía.</li>}
          </ul>
          <Link href="/comercial/contactos" className={styles.verTodos}>
            Ver todos los Contactos →
          </Link>
        </Card>

        <Card title="Leads recientes">
          <ul className={styles.list}>
            {leads.slice(0, 8).map((lead) => (
              <li key={lead.id} className={styles.row}>
                <Link href={`/comercial/leads/${lead.id}`} className={styles.rowTitle}>
                  {lead.contacto?.nombreCompleto ?? 'Contacto'}
                </Link>
                <span className={styles.rowMeta}>
                  <Badge variant={varianteEstado(lead.estado.codigo)}>{lead.estado.etiqueta}</Badge>
                  <span>{formatFecha(lead.createdAt)}</span>
                </span>
              </li>
            ))}
            {leads.length === 0 && <li className={styles.empty}>Sin Leads todavía.</li>}
          </ul>
          <Link href="/comercial/leads" className={styles.verTodos}>
            Ver todos los Leads →
          </Link>
        </Card>

        <Card title="Consultas recientes">
          <ul className={styles.list}>
            {consultas.slice(0, 8).map((consulta) => (
              <li key={consulta.id} className={styles.row}>
                <Link href={`/comercial/contactos/${consulta.contactoId}`} className={styles.rowTitle}>
                  {consulta.contacto?.nombreCompleto ?? 'Contacto'}
                </Link>
                <span className={styles.rowMeta}>
                  <Badge variant={varianteEstado(consulta.estado.codigo)}>{consulta.estado.etiqueta}</Badge>
                  <span>{formatDia(consulta.fecha)}</span>
                  {!consulta.leadId && <span className={styles.sinLead}>sin Lead</span>}
                </span>
              </li>
            ))}
            {consultas.length === 0 && <li className={styles.empty}>Sin Consultas todavía.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export const dynamic = 'force-dynamic';

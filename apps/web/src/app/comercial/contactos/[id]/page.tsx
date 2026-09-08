import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, apiGet } from '@/shared/lib/api/client';
import type { AsignacionRol, Consulta, Contacto, Conversacion, Lead } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatFecha, formatFechaHora } from '@/shared/lib/format';
import { Badge, Card } from '@/shared/ui';
import { ConsultaCard } from '../ConsultaCard';
import { NuevaConsultaButton } from '../NuevaConsultaButton';
import { AsignarRolButton } from './AsignarRolButton';
import { EditarContactoButton } from './EditarContactoButton';
import styles from '../contacto-detail.module.css';

export default async function ContactoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let contacto: Contacto;
  try {
    contacto = await apiGet<Contacto>(`/contactos/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const [leads, consultas, conversaciones, roles] = await Promise.all([
    apiGet<Lead[]>(`/leads?contactoId=${id}`),
    apiGet<Consulta[]>(`/consultas?contactoId=${id}`),
    apiGet<Conversacion[]>(`/conversaciones?contactoId=${id}`),
    apiGet<AsignacionRol[]>(`/asignaciones-rol?contactoId=${id}`),
  ]);

  return (
    <div>
      <p className={styles.breadcrumb}>
        <Link href="/comercial/contactos">← Contactos</Link>
      </p>
      <div className={styles.sectionHeader}>
        <div>
          <h1>{contacto.nombreCompleto}</h1>
          <p className={styles.subtitle}>
            {contacto.tipoDocumento?.etiqueta ?? 'Doc.'} {contacto.numeroDocumento}
            {contacto.telefono && ` · ${contacto.telefono}`}
            {contacto.email && ` · ${contacto.email}`}
          </p>
        </div>
        <EditarContactoButton contacto={contacto} />
      </div>

      {leads.length > 1 && (
        <p className={styles.aviso}>Este Contacto tiene {leads.length} Leads simultáneos — no es un error.</p>
      )}

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Roles de Contacto ({roles.length})</h2>
          <AsignarRolButton contactoId={id} />
        </div>
        <ul className={styles.list}>
          {roles.map((rol) => (
            <li key={rol.id} className={styles.row}>
              <span className={styles.rowTitle}>{rol.rol.etiqueta}</span>
              <span className={styles.rowMeta}>
                <Badge variant={rol.vigenteHasta ? 'neutral' : 'success'}>{rol.vigenteHasta ? 'Cerrado' : 'Vigente'}</Badge>
                <span>
                  desde {formatFecha(rol.vigenteDesde)}
                  {rol.vigenteHasta ? ` hasta ${formatFecha(rol.vigenteHasta)}` : ''}
                </span>
              </span>
            </li>
          ))}
          {roles.length === 0 && <li className={styles.empty}>Sin roles asignados todavía.</li>}
        </ul>
      </div>

      <div className={styles.section}>
        <h2>Leads ({leads.length})</h2>
        <div className={styles.leadsGrid}>
          {leads.map((lead) => (
            <Link key={lead.id} href={`/comercial/leads/${lead.id}`} className={styles.leadCard}>
              <Badge variant={varianteEstado(lead.estado.codigo)}>{lead.estado.etiqueta}</Badge>
              <span>{lead.origen.etiqueta}</span>
            </Link>
          ))}
          {leads.length === 0 && <p className={styles.empty}>Sin Leads.</p>}
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Consultas ({consultas.length})</h2>
          <NuevaConsultaButton contactoId={id} leadsDelContacto={leads} />
        </div>
        <div className={styles.consultasList}>
          {consultas.map((consulta) => (
            <ConsultaCard key={consulta.id} consulta={consulta} leadsDelContacto={leads} />
          ))}
          {consultas.length === 0 && <p className={styles.empty}>Sin Consultas.</p>}
        </div>
      </div>

      <div className={styles.section}>
        <h2>Conversaciones ({conversaciones.length})</h2>
        <Card>
          <ul className={styles.list}>
            {conversaciones.map((conv) => (
              <li key={conv.id} className={styles.row}>
                <Link href={`/comercial/conversaciones/${conv.id}`} className={styles.rowTitle}>
                  {conv.canal.etiqueta} {conv.referenciaExterna ? `— ${conv.referenciaExterna}` : ''}
                </Link>
                <span className={styles.rowMeta}>
                  <span>{conv._count?.mensajes ?? 0} mensajes</span>
                  <span>{formatFechaHora(conv.updatedAt)}</span>
                </span>
              </li>
            ))}
            {conversaciones.length === 0 && <li className={styles.empty}>Sin Conversaciones.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export const dynamic = 'force-dynamic';

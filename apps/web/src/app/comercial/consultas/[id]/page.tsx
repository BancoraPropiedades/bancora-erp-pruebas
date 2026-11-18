import { AnotarReciente } from '@/features/recientes/AnotarReciente';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { InteraccionesContacto } from '@/features/interacciones/InteraccionesContacto';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Consulta } from '@/shared/lib/api/types';
import { varianteEstado } from '@/shared/lib/estado-variant';
import { formatDia, formatFecha } from '@/shared/lib/format';
import { Badge, Card } from '@/shared/ui';
import { ConsultaCard } from '../../contactos/ConsultaCard';
import { AgenteAsignadoLabel } from './AgenteAsignadoLabel';
import { ConsultaActions } from './ConsultaActions';
import { ObservacionesConsulta } from './ObservacionesConsulta';
import styles from './consulta-detail.module.css';

/**
 * Ficha de una Consulta (2026-11-18: reemplaza a la del Lead): qué busca,
 * lo que contó, en qué etapa está, quién la sigue y las interacciones.
 */
export default async function ConsultaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let consulta: Consulta;
  try {
    consulta = await apiGetServidor<Consulta>(`/consultas/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  const nombre = consulta.contacto?.nombreCompleto ?? 'Consulta';

  return (
    <div>
      <AnotarReciente
        href={`/comercial/consultas/${id}`}
        titulo={`Consulta · ${nombre}`}
        tipo="consulta"
      />
      <p className={styles.breadcrumb}>
        <Link href="/comercial/consultas">← Consultas</Link>
      </p>
      <div className={styles.header}>
        <div>
          <h1>{nombre}</h1>
          <p className={styles.subtitle}>
            <Link href={`/comercial/contactos/${consulta.contactoId}`}>Ver ficha del contacto</Link>
            {consulta.contacto?.telefono && ` · ${consulta.contacto.telefono}`} · Consulta del{' '}
            {formatDia(consulta.fecha)}
            {consulta.origen && ` · vino por ${consulta.origen.etiqueta}`}
          </p>
        </div>
        <Badge variant={varianteEstado(consulta.estado.codigo)}>{consulta.estado.etiqueta}</Badge>
      </div>

      <div className={styles.grid}>
        <div className={styles.columna}>
          <ConsultaCard consulta={consulta} titulo="Qué busca" sinObservaciones />
          <ObservacionesConsulta consulta={consulta} />
        </div>
        <div className={styles.columna}>
          <ConsultaActions consulta={consulta} />
          <Card title="Seguimiento">
            <dl className={styles.dl}>
              <dt>La sigue</dt>
              <dd>
                <AgenteAsignadoLabel usuarioId={consulta.agenteAsignadoId} />
              </dd>
              <dt>Prioridad</dt>
              <dd>{consulta.prioridad?.etiqueta ?? '—'}</dd>
              {consulta.proximaAccion && (
                <>
                  <dt>Próxima acción</dt>
                  <dd>
                    {consulta.proximaAccion}
                    {consulta.proximaAccionFecha && ` (${formatDia(consulta.proximaAccionFecha)})`}
                  </dd>
                </>
              )}
              <dt>Cargada</dt>
              <dd>{formatFecha(consulta.createdAt)}</dd>
              {consulta.motivoPerdida && (
                <>
                  <dt>Motivo de pérdida</dt>
                  <dd>{consulta.motivoPerdida.etiqueta}</dd>
                </>
              )}
              {consulta.cerradoAt && (
                <>
                  <dt>Cerrada</dt>
                  <dd>{formatFecha(consulta.cerradoAt)}</dd>
                </>
              )}
            </dl>
          </Card>
        </div>
      </div>

      <div className={styles.interacciones}>
        <InteraccionesContacto contactoId={consulta.contactoId} consultaFija={consulta.id} />
      </div>
    </div>
  );
}

export const dynamic = 'force-dynamic';

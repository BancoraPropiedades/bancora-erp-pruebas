import clsx from 'clsx';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError, apiGet } from '@/shared/lib/api/client';
import type { Conversacion, Mensaje, Usuario } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import { Card } from '@/shared/ui';
import styles from './conversacion-detail.module.css';

export default async function ConversacionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let conversacion: Conversacion;
  try {
    conversacion = await apiGet<Conversacion>(`/conversaciones/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const [mensajes, usuarios] = await Promise.all([
    apiGet<Mensaje[]>(`/conversaciones/${id}/mensajes`),
    apiGet<Usuario[]>('/usuarios'),
  ]);

  return (
    <div>
      <p className={styles.breadcrumb}>
        <Link href={`/comercial/contactos/${conversacion.contactoId}`}>← {conversacion.contacto?.nombreCompleto ?? 'Contacto'}</Link>
      </p>
      <h1>
        Conversación — {conversacion.canal.etiqueta}
      </h1>
      <p className={styles.subtitle}>
        {mensajes.length} mensajes. Solo lectura: es un registro append-only (docs/02_DATABASE_DESIGN.md §29.4) — no se
        edita ni se borra desde acá.
      </p>

      <Card>
        <div className={styles.thread}>
          {mensajes.map((mensaje) => {
            const remitente = usuarios.find((u) => u.id === mensaje.remitenteUsuarioId);
            const saliente = mensaje.direccion === 'SALIENTE';
            return (
              <div key={mensaje.id} className={clsx(styles.bubbleRow, saliente && styles.bubbleRowSaliente)}>
                <div className={clsx(styles.bubble, saliente ? styles.saliente : styles.entrante)}>
                  <p>{mensaje.contenido ?? <em>(sin contenido de texto)</em>}</p>
                  <div className={styles.meta}>
                    {saliente && <span>{remitente?.nombreCompleto ?? 'Agente no identificado'}</span>}
                    <span>{formatFechaHora(mensaje.fechaHora)}</span>
                  </div>
                </div>
              </div>
            );
          })}
          {mensajes.length === 0 && <p className={styles.empty}>Sin mensajes en esta Conversación.</p>}
        </div>
      </Card>
    </div>
  );
}

export const dynamic = 'force-dynamic';

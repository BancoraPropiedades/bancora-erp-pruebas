import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ApiError } from '@/shared/lib/api/client';
import { apiGetServidor } from '@/shared/lib/api/server';
import type { Conversacion, Mensaje } from '@/shared/lib/api/types';
import { Card } from '@/shared/ui';
import { MensajesThread } from './MensajesThread';
import styles from './conversacion-detail.module.css';

export default async function ConversacionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let conversacion: Conversacion;
  try {
    conversacion = await apiGetServidor<Conversacion>(`/conversaciones/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  // `usuarios` ya no se resuelve acá (Server Component): `GET /usuarios`
  // dejó de ser público (feat/auth-mvp, Fase 10) y la cookie `HttpOnly` de
  // sesión solo la adjunta el navegador — `MensajesThread` resuelve el
  // remitente de cada Mensaje del lado del cliente (`useUsuarios()`).
  const mensajes = await apiGetServidor<Mensaje[]>(`/conversaciones/${id}/mensajes`);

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
        <MensajesThread mensajes={mensajes} />
      </Card>
    </div>
  );
}

export const dynamic = 'force-dynamic';

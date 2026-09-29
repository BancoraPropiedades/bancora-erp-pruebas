'use client';

import Link from 'next/link';
import { Button } from '@/shared/ui';
import styles from '../contacto-detail.module.css';

/** Boundary de error del segmento — no técnico: la API pudo no responder, no exponemos el detalle. */
export default function ContactoError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div>
      <p className={styles.breadcrumb}>
        <Link href="/comercial/contactos">← Contactos</Link>
      </p>
      <h1>No se pudo cargar este Contacto</h1>
      <p className={styles.subtitle}>Hubo un problema de conexión con el servidor. Probá de nuevo en un momento.</p>
      <Button variant="secondary" onClick={reset}>
        Reintentar
      </Button>
    </div>
  );
}

'use client';

import { Button } from '@/shared/ui';
import styles from './contactos.module.css';

/** Boundary de error del segmento — no técnico: la API pudo no responder, no exponemos el detalle. */
export default function ContactosError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div>
      <h1>Contactos</h1>
      <p className={styles.subtitle}>No se pudo cargar el listado — hubo un problema de conexión con el servidor.</p>
      <Button variant="secondary" onClick={reset}>
        Reintentar
      </Button>
    </div>
  );
}

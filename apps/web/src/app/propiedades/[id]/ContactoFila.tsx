import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Contacto } from '@/shared/lib/api/types';
import { linkWhatsApp, numeroWhatsApp } from '@/shared/lib/cumpleanos';
import { Button } from '@/shared/ui';
import styles from './propiedad-detail.module.css';

/**
 * Una persona vinculada a la propiedad (propietario, inquilino, garante):
 * nombre con link a su ficha, su teléfono y cómo hablarle con un toque.
 */
export function ContactoFila({ contacto, meta }: { contacto: Contacto; meta: ReactNode }) {
  const whatsapp = numeroWhatsApp(contacto.telefono) ? linkWhatsApp(contacto.telefono, '') : null;
  return (
    <li className={styles.personaFila}>
      <div className={styles.personaDatos}>
        <Link href={`/comercial/contactos/${contacto.id}`} className={styles.rowTitle}>
          {contacto.nombreCompleto}
        </Link>
        <span className={styles.rowMeta}>
          {meta}
          {contacto.telefono && <span>{contacto.telefono}</span>}
          {contacto.email && <span>{contacto.email}</span>}
        </span>
      </div>
      <span className={styles.personaAcciones}>
        {whatsapp && (
          <Button asChild size="sm" variant="secondary">
            <a href={whatsapp} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          </Button>
        )}
        {contacto.telefono && (
          <Button asChild size="sm" variant="ghost">
            <a href={`tel:${contacto.telefono.replace(/[^\d+]/g, '')}`}>Llamar</a>
          </Button>
        )}
      </span>
    </li>
  );
}

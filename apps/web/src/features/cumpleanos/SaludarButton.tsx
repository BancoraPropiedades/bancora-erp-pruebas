'use client';

import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import { armarSaludo, linkCorreo, linkWhatsApp, SALUDO_POR_DEFECTO } from '@/shared/lib/cumpleanos';
import { Button } from '@/shared/ui';
import styles from './cumpleanos.module.css';

/** El saludo propio de quien está usando la app (se pide una vez por pantalla). */
let pedido: Promise<string> | null = null;
function plantillaPropia(): Promise<string> {
  pedido ??= apiGet<{ texto: string | null; porDefecto: string }>('/cumpleanos/saludo')
    .then((r) => r.texto || r.porDefecto)
    .catch(() => SALUDO_POR_DEFECTO);
  return pedido;
}

/** Después de guardar un saludo nuevo en Mi cuenta. */
export function olvidarSaludo() {
  pedido = null;
}

/**
 * Saludo de cumpleaños con un toque (2026-11-18): abre WhatsApp o el correo
 * con el mensaje armado — se manda desde ahí, la app no envía nada sola.
 */
export function SaludarButton({
  contacto,
  saludo,
  tamano = 'sm',
}: {
  contacto: { nombreCompleto: string; telefono: string | null; email: string | null };
  /** Ya armado (desde `GET /cumpleanos`); si falta, se arma con el saludo propio. */
  saludo?: string;
  tamano?: 'sm' | 'md';
}) {
  const [texto, setTexto] = useState(saludo ?? '');

  useEffect(() => {
    if (saludo) return;
    let vigente = true;
    void plantillaPropia().then(
      (p) => vigente && setTexto(armarSaludo(p, contacto.nombreCompleto)),
    );
    return () => {
      vigente = false;
    };
  }, [saludo, contacto.nombreCompleto]);

  const whatsapp = texto ? linkWhatsApp(contacto.telefono, texto) : null;
  const correo = texto ? linkCorreo(contacto.email, '¡Feliz cumpleaños!', texto) : null;
  if (!whatsapp && !correo)
    return <span className={styles.sinMedio}>Sin teléfono ni correo para saludarlo</span>;

  return (
    <span className={styles.saludar}>
      {whatsapp && (
        <Button asChild size={tamano} variant="primary">
          <a href={whatsapp} target="_blank" rel="noreferrer">
            Saludar por WhatsApp
          </a>
        </Button>
      )}
      {correo && (
        <Button asChild size={tamano} variant="secondary">
          <a href={correo}>Por correo</a>
        </Button>
      )}
    </span>
  );
}

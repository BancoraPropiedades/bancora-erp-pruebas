'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';
import type { EstadoGoogleCalendar } from '@/shared/lib/api/types';
import { Button } from '@/shared/ui';
import styles from './page.module.css';

const CLAVE_POSPUESTO = 'bancora.avisoGoogleCalendar.pospuestoHasta';
const DIAS_POSPUESTO = 7;

function pospuesto(): boolean {
  try {
    return Number(localStorage.getItem(CLAVE_POSPUESTO) ?? 0) > Date.now();
  } catch {
    return false;
  }
}

/**
 * Invitación a conectar Google Calendar (2026-11-12, fase 2 del plan de
 * mejoras): es lo que hace llegar al celular los avisos de Tareas y Eventos.
 * Solo aparece a quien no lo conectó; "Ahora no" la esconde una semana.
 */
export function AvisoGoogleCalendar() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (pospuesto()) return;
    apiGet<EstadoGoogleCalendar>('/integraciones/google-calendar/estado')
      .then((estado) => setVisible(!estado.conectado))
      .catch(() => setVisible(false));
  }, []);

  if (!visible) return null;

  function posponer() {
    try {
      localStorage.setItem(CLAVE_POSPUESTO, String(Date.now() + DIAS_POSPUESTO * 24 * 3600_000));
    } catch {
      // Sin almacenamiento local solo se esconde hasta recargar.
    }
    setVisible(false);
  }

  return (
    <div className={styles.avisoGoogle} role="status">
      <div>
        <strong>Recibí los avisos en tu celular</strong>
        <p>
          Conectá tu Google Calendar: tus tareas y eventos te van a avisar en el teléfono a través de la app Google
          Calendar, sin llenarte el correo.
        </p>
      </div>
      <div className={styles.avisoGoogleAcciones}>
        <Button variant="ghost" size="sm" onClick={posponer}>
          Ahora no
        </Button>
        <Button variant="primary" size="sm" asChild>
          <Link href="/plataforma/mi-cuenta">Conectar</Link>
        </Button>
      </div>
    </div>
  );
}

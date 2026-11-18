'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { API_URL } from '@/shared/lib/api/config';
import { apiGet, apiPost } from '@/shared/lib/api/client';
import type { EstadoGoogleCalendar } from '@/shared/lib/api/types';
import { Badge, Button, Card } from '@/shared/ui';
import { CambiarPasswordCard } from './CambiarPasswordCard';
import { SaludoCumpleanosCard } from './SaludoCumpleanosCard';
import styles from './mi-cuenta.module.css';

/**
 * "Mi cuenta" (2026-09-22) — primera pantalla real del dominio Plataforma:
 * conexión personal con Google Calendar para sincronizar Tareas y Eventos
 * de Agenda (BYOK a nivel app, ver env.schema.ts). Client Component: el
 * estado depende de la sesión y `/integraciones/google-calendar/estado`
 * requiere cookie de sesión, que un Server Component no tiene (mismo
 * motivo que Financiero — ver `shared/lib/api/client.ts`).
 *
 * `useSearchParams()` exige un límite `Suspense` alrededor (requisito de
 * Next.js App Router) — de ahí el wrapper de acá abajo.
 */
export default function MiCuentaPage() {
  return (
    <Suspense fallback={null}>
      <MiCuentaContenido />
    </Suspense>
  );
}

function MiCuentaContenido() {
  const searchParams = useSearchParams();
  const resultado = searchParams.get('google'); // 'conectado' | 'error' | null, al volver del callback de Google
  const [estado, setEstado] = useState<EstadoGoogleCalendar | null>(null);
  const [desconectando, setDesconectando] = useState(false);

  function recargar() {
    apiGet<EstadoGoogleCalendar>('/integraciones/google-calendar/estado')
      .then(setEstado)
      .catch(() => setEstado({ conectado: false, googleEmail: null }));
  }

  useEffect(recargar, []);

  async function desconectar() {
    setDesconectando(true);
    try {
      await apiPost('/integraciones/google-calendar/desconectar', {});
      recargar();
    } finally {
      setDesconectando(false);
    }
  }

  // `conectar` es una navegación de nivel superior y no pasa por el renovado
  // automático de sesión de `apiGet`: si la página quedó abierta más de 15 min
  // el access token venció y la API respondería 401. Se renueva antes de salir.
  async function conectar(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    const destino = e.currentTarget.href;
    await apiGet<EstadoGoogleCalendar>('/integraciones/google-calendar/estado').catch(() => null);
    window.location.href = destino;
  }

  if (estado === null) return null;

  return (
    <div>
      <div className={styles.header}>
        <div>
          <h1>Mi cuenta</h1>
          <p className={styles.subtitle}>
            Preferencias personales — nada de esto lo ve el resto del equipo.
          </p>
        </div>
      </div>

      {resultado === 'conectado' && (
        <p className={styles.avisoOk}>Tu cuenta de Google quedó conectada (Calendar y Tasks).</p>
      )}
      {resultado === 'error' && (
        <p className={styles.avisoError}>
          No se pudo completar la conexión con Google — probá de nuevo.
        </p>
      )}

      <Card title="Google Calendar y Google Tasks">
        <p className={styles.descripcion}>
          Conectá tu cuenta de Google para que tus Tareas con vencimiento y tus Eventos de Agenda
          (visitas, firmas, llamados, reuniones) aparezcan también en tu calendario de Google.
          Funciona en los dos sentidos: lo que cargues o cambies en Google también aparece en la
          Agenda de Bancora (se actualiza cada pocos minutos).
        </p>
        <p className={styles.descripcion}>
          <strong>Avisos en el celular:</strong> instalá la app Google Calendar con esta misma
          cuenta y dejá activadas sus notificaciones. Los eventos te avisan 30 minutos antes y las
          tareas, el día anterior a las 18:00. Al conectar, lo que ya tenías pendiente se copia a tu
          calendario en unos minutos.
        </p>
        <p className={styles.descripcion}>
          <strong>Google Tasks:</strong> tus tareas abiertas aparecen en la lista «Bancora» de
          Google Tasks (en el celular, en Gmail y en Calendar). Lo que tildes, cambies o agregues en
          esa lista vuelve a Bancora en unos minutos. Google Tasks no guarda la hora: los
          recordatorios figuran en su día, con la hora en la nota.
        </p>

        {estado.conectado ? (
          <div className={styles.estadoRow}>
            <div>
              <Badge variant="success">Conectado</Badge>
              <span className={styles.email}>{estado.googleEmail}</span>
              {estado.googleTasks ? (
                <Badge variant="success">Google Tasks activo</Badge>
              ) : (
                <Badge variant="warning">Google Tasks sin permiso</Badge>
              )}
            </div>
            <div className={styles.estadoAcciones}>
              {!estado.googleTasks && (
                <Button variant="primary" asChild>
                  <a href={`${API_URL}/integraciones/google-calendar/conectar`} onClick={conectar}>
                    Reconectar para sumar Google Tasks
                  </a>
                </Button>
              )}
              <Button variant="ghost" onClick={desconectar} disabled={desconectando}>
                {desconectando ? 'Desconectando…' : 'Desconectar'}
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.estadoRow}>
            <Badge variant="neutral">Sin conectar</Badge>
            <Button variant="primary" asChild>
              <a href={`${API_URL}/integraciones/google-calendar/conectar`} onClick={conectar}>
                Conectar con Google
              </a>
            </Button>
          </div>
        )}
      </Card>

      <SaludoCumpleanosCard />

      <CambiarPasswordCard />
    </div>
  );
}

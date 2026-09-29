'use client';

import clsx from 'clsx';
import { useUsuarios } from '@/shared/lib/api/useUsuarios';
import type { Mensaje } from '@/shared/lib/api/types';
import { formatFechaHora } from '@/shared/lib/format';
import styles from './conversacion-detail.module.css';

/**
 * Hilo de Mensajes de una Conversación. Client-only porque necesita
 * resolver el nombre del remitente vía `GET /usuarios` — endpoint que ya
 * no es público (feat/auth-mvp, Fase 10) y cuyo token de sesión solo
 * existe en el navegador, no en el Server Component padre que sigue
 * resolviendo la Conversación y los Mensajes en sí (ambos públicos).
 */
export function MensajesThread({ mensajes }: { mensajes: Mensaje[] }) {
  const { usuarios } = useUsuarios();

  if (mensajes.length === 0) {
    return <p className={styles.empty}>Sin mensajes en esta Conversación.</p>;
  }

  return (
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
    </div>
  );
}

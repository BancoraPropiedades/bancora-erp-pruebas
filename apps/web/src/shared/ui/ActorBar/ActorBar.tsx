'use client';

import { useActor } from '@/shared/lib/api/actor';
import styles from './ActorBar.module.css';

/**
 * Barra "actuando como" — visible en todo Workspace del CRM que permita
 * escribir. Es la única forma honesta de atribuir una acción a un Usuario
 * mientras no exista login real (ver `shared/lib/api/actor.tsx`): en vez de
 * ocultar la ausencia de sesión, se la muestra y se la deja elegir.
 */
export function ActorBar() {
  const { usuarios, actorId, setActorId, cargando } = useActor();

  if (cargando) return null;

  if (usuarios.length === 0) {
    return (
      <div className={styles.bar}>
        <span className={styles.empty}>
          No hay Usuarios cargados — corré el seed (`pnpm db:seed`) para poder actuar como un agente.
        </span>
      </div>
    );
  }

  return (
    <div className={styles.bar}>
      <span className={styles.label}>Actuando como</span>
      <select
        className={styles.select}
        value={actorId ?? ''}
        onChange={(event) => setActorId(event.target.value)}
        aria-label="Usuario que realiza las acciones (sin login real todavía)"
      >
        {usuarios.map((usuario) => (
          <option key={usuario.id} value={usuario.id}>
            {usuario.nombreCompleto} — {usuario.rolAcceso}
          </option>
        ))}
      </select>
    </div>
  );
}

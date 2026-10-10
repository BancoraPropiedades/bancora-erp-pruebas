'use client';

import { useState, type FormEvent } from 'react';
import { ApiError, apiPost } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { getUsuario, setUsuario } from '@/shared/lib/api/session-store';
import { Button, Card } from '@/shared/ui';
import styles from './mi-cuenta.module.css';

/** Mismo mínimo que valida la API (`CambiarPasswordDto`). */
const LARGO_MINIMO = 10;

/** Cambio de la contraseña propia — exige la actual (`POST /auth/cambiar-password`). */
export function CambiarPasswordCard() {
  const { usuario } = useSession();
  const debeCambiar = !!usuario?.debeCambiarPassword;
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);

  async function cambiar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setListo(false);
    if (nueva.length < LARGO_MINIMO) return setError(`La contraseña nueva debe tener al menos ${LARGO_MINIMO} caracteres.`);
    if (nueva !== repetida) return setError('La contraseña nueva y su repetición no coinciden.');

    setEnviando(true);
    try {
      await apiPost('/auth/cambiar-password', { passwordActual: actual, passwordNueva: nueva });
      setActual('');
      setNueva('');
      setRepetida('');
      setListo(true);
      // Si era una contraseña temporal, la app deja de forzar esta pantalla.
      const usuario = getUsuario();
      if (usuario?.debeCambiarPassword) setUsuario({ ...usuario, debeCambiarPassword: false });
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? 'Demasiados intentos — esperá unos minutos y probá de nuevo.'
          : err instanceof Error
            ? err.message
            : 'No se pudo cambiar la contraseña.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={styles.seccion}>
      <Card title="Contraseña">
        {debeCambiar && (
          <p className={styles.avisoTemporal}>
            Estás usando una contraseña temporal. Elegí una propia para seguir usando Bancora: en “Contraseña actual” poné la
            temporal que te pasaron.
          </p>
        )}
        {listo && <p className={styles.avisoOk}>Tu contraseña quedó cambiada.</p>}
        <form className={styles.form} onSubmit={cambiar}>
          <label>
            Contraseña actual
            <input type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} />
          </label>
          <label>
            Contraseña nueva (mínimo {LARGO_MINIMO} caracteres)
            <input type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} />
          </label>
          <label>
            Repetir contraseña nueva
            <input type="password" autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} />
          </label>
          {error && <p className={styles.error}>{error}</p>}
          <div>
            <Button type="submit" variant="primary" disabled={!actual || !nueva || !repetida || enviando}>
              {enviando ? 'Guardando…' : 'Cambiar contraseña'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

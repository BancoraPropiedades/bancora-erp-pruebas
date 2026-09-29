'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError } from '@/shared/lib/api/client';
import { useSession } from '@/shared/lib/api/session';
import { Button } from '@/shared/ui';
import styles from './login.module.css';

/**
 * Login MVP (feat/auth-mvp — docs/00_PROJECT_VISION.md §5.1). Única
 * puerta de entrada al sistema: email + contraseña, sin recuperación de
 * contraseña, sin SSO, sin MFA (fuera de alcance por instrucción
 * explícita). El mensaje de error es siempre genérico — el backend nunca
 * distingue "no existe" de "contraseña incorrecta".
 */
export default function LoginPage() {
  const router = useRouter();
  const { login } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await login(email, password);
      router.replace('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión. Probá de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={styles.page}>
      <form className={styles.card} onSubmit={onSubmit}>
        <div className={styles.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG de marca servido tal cual */}
          <img src="/brand/logo-ink.svg" alt="Bancora Propiedades" width={190} height={46} className={styles.logo} />
          <span className={styles.subtitle}>Sistema de Gestión</span>
        </div>

        <label className={styles.field}>
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={enviando}
          />
        </label>

        <label className={styles.field}>
          <span>Contraseña</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={enviando}
          />
        </label>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" block disabled={enviando || !email || !password}>
          {enviando ? 'Ingresando…' : 'Iniciar sesión'}
        </Button>
      </form>
    </div>
  );
}

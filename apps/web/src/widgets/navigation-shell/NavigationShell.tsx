'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useSession } from '@/shared/lib/api/session';
import { Header } from './Header/Header';
import { Rail } from './Rail/Rail';
import styles from './NavigationShell.module.css';

const RUTA_LOGIN = '/login';
const RUTA_MI_CUENTA = '/plataforma/mi-cuenta';

/**
 * Navigation Shell. Compone el riel de navegación y el header; el
 * contenido de cada dominio es, por ahora, una página placeholder (ver
 * `src/app/(domains)/*`).
 *
 * Guardia de sesión (feat/auth-mvp — docs/00_PROJECT_VISION.md §5.1): sin
 * usuario autenticado, redirige a `/login` y no llega a montar el chrome
 * de la aplicación (Rail/Header) ni el contenido de la página — evita el
 * parpadeo de mostrar datos de negocio antes de expulsar al usuario.
 * `/login` es la única ruta que se renderiza sin este chrome ni esta
 * guardia, para no crear un loop de redirección.
 */
export function NavigationShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { status, usuario } = useSession();
  const enLogin = pathname === RUTA_LOGIN;

  // Cerrar el drawer mobile al navegar.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!enLogin && status === 'unauthenticated') {
      router.replace(RUTA_LOGIN);
    }
  }, [enLogin, status, router]);

  // Contraseña temporal (alta o restablecimiento desde el panel de Usuarios,
  // 2026-10-10): hasta cambiarla, la única pantalla disponible es Mi cuenta.
  const debeCambiar = status === 'authenticated' && !!usuario?.debeCambiarPassword;
  useEffect(() => {
    if (debeCambiar && pathname !== RUTA_MI_CUENTA) router.replace(RUTA_MI_CUENTA);
  }, [debeCambiar, pathname, router]);

  if (enLogin) {
    return <>{children}</>;
  }

  if (status !== 'authenticated' || (debeCambiar && pathname !== RUTA_MI_CUENTA)) {
    // 'loading': todavía no se sabe si hay sesión — no mostrar nada del
    // shell para evitar el parpadeo. 'unauthenticated': el efecto de
    // arriba ya está redirigiendo a /login.
    return null;
  }

  return (
    <div className={styles.shell}>
      <Rail mobileOpen={mobileOpen} />
      <div className={styles.mainCol}>
        <Header onMobileMenuClick={() => setMobileOpen((prev) => !prev)} />
        <main className={styles.pageContent}>{children}</main>
      </div>
    </div>
  );
}

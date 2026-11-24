'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { ConsultaRapidaDialog } from '@/features/consulta-rapida/ConsultaRapidaDialog';
import { NuevoContactoGlobal } from '@/features/contacto-selector/NuevoContactoGlobal';
import { useSession } from '@/shared/lib/api/session';
import { Header } from './Header/Header';
import { MobileNav } from './MobileNav/MobileNav';
import { Rail } from './Rail/Rail';
import { SectionTabs } from './SectionTabs/SectionTabs';
import styles from './NavigationShell.module.css';

const RUTA_LOGIN = '/login';
const RUTA_MI_CUENTA = '/plataforma/mi-cuenta';

/**
 * Navigation Shell: barra lateral de áreas (escritorio), barra inferior
 * (celular), encabezado y, arriba de cada página, las pestañas de su área
 * (revisión de navegación del 2026-11-17 — ver `shared/config/domains.ts`).
 *
 * Guardia de sesión (feat/auth-mvp — docs/00_PROJECT_VISION.md §5.1): sin
 * usuario autenticado, redirige a `/login` y no llega a montar el chrome
 * de la aplicación ni el contenido de la página — evita el parpadeo de
 * mostrar datos de negocio antes de expulsar al usuario. `/login` es la
 * única ruta que se renderiza sin este chrome ni esta guardia, para no
 * crear un loop de redirección.
 */
export function NavigationShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, usuario } = useSession();
  const enLogin = pathname === RUTA_LOGIN;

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
      <Rail />
      <div className={styles.mainCol}>
        <Header />
        <main className={styles.pageContent}>
          <SectionTabs />
          {children}
        </main>
      </div>
      <MobileNav />
      {/* "+ Nuevo" → Consulta: se abre encima de cualquier pantalla. */}
      <ConsultaRapidaDialog global />
      {/* Buscador → "Crear contacto «…»" cuando la persona no aparece. */}
      <NuevoContactoGlobal />
    </div>
  );
}

'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Header } from './Header/Header';
import { Rail } from './Rail/Rail';
import styles from './NavigationShell.module.css';

/**
 * Navigation Shell — único entregable de UI de esta etapa
 * (docs — decisión aprobada: "Implementar únicamente el Navigation
 * Shell"). Compone el riel de navegación y el header; el contenido de
 * cada dominio es, por ahora, una página placeholder (ver
 * `src/app/(domains)/*`).
 */
export function NavigationShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  // Cerrar el drawer mobile al navegar.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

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

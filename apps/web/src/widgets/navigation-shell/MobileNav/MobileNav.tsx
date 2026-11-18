'use client';

import * as RadixDialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from '@/shared/lib/api/session';
import { ACCESOS_MOVIL, NAV_AREAS, PANTALLAS_EXTRA, areaDeRuta, estaEn, pestanaDeRuta, puedeVer } from '@/shared/config/domains';
import { GridIcon, XIcon } from '@/shared/lib/icons';
import styles from './MobileNav.module.css';

/**
 * Navegación del celular (revisión del 2026-11-17, mobile first): barra
 * inferior con los cuatro accesos de todos los días al alcance del pulgar
 * y "Más", que abre todas las áreas con sus pestañas. Solo se ve en
 * pantallas angostas; en escritorio manda la barra lateral.
 */
export function MobileNav() {
  const pathname = usePathname();
  const { roles } = useSession();
  const [masAbierto, setMasAbierto] = useState(false);

  useEffect(() => {
    setMasAbierto(false);
  }, [pathname]);

  const directo = ACCESOS_MOVIL.find((a) => (a.route === '/' ? pathname === '/' : a.prefijos.some((p) => estaEn(pathname, p))));
  const areaActual = areaDeRuta(pathname);
  const tabActual = areaActual ? pestanaDeRuta(areaActual, pathname) : undefined;

  return (
    <>
      <nav className={styles.barra} aria-label="Accesos rápidos">
        {ACCESOS_MOVIL.map((acceso) => {
          const Icon = acceso.icon;
          const activo = acceso.slug === directo?.slug && !masAbierto;
          return (
            <Link
              key={acceso.slug}
              href={acceso.route}
              className={clsx(styles.boton, activo && styles.activo)}
              aria-current={activo ? 'page' : undefined}
            >
              <Icon aria-hidden />
              <span>{acceso.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={clsx(styles.boton, (masAbierto || !directo) && styles.activo)}
          onClick={() => setMasAbierto(true)}
          aria-haspopup="dialog"
          aria-expanded={masAbierto}
        >
          <GridIcon aria-hidden />
          <span>Más</span>
        </button>
      </nav>

      <RadixDialog.Root open={masAbierto} onOpenChange={setMasAbierto}>
        <RadixDialog.Portal>
          <RadixDialog.Overlay className={styles.fondo} />
          <RadixDialog.Content className={styles.hoja} aria-describedby={undefined}>
            <div className={styles.hojaCabecera}>
              <RadixDialog.Title className={styles.hojaTitulo}>Todas las secciones</RadixDialog.Title>
              <RadixDialog.Close className={styles.cerrar} aria-label="Cerrar">
                <XIcon />
              </RadixDialog.Close>
            </div>
            <div className={styles.areas}>
              {NAV_AREAS.filter((a) => puedeVer(a.roles, roles)).map((area) => {
                const Icon = area.icon;
                const tabs = area.tabs.filter((t) => puedeVer(t.roles, roles));
                return (
                  <section key={area.slug} className={styles.area}>
                    <Link href={area.route} className={clsx(styles.areaTitulo, area.slug === areaActual?.slug && styles.areaActual)}>
                      <Icon aria-hidden />
                      {area.label}
                    </Link>
                    {tabs.length > 1 && (
                      <div className={styles.pestanas}>
                        {tabs.map((tab) => (
                          <Link
                            key={tab.slug}
                            href={tab.route}
                            className={clsx(styles.pestana, area.slug === areaActual?.slug && tab.slug === tabActual?.slug && styles.pestanaActual)}
                          >
                            {tab.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
              <section className={styles.area}>
                <div className={styles.pestanas}>
                  {PANTALLAS_EXTRA.map((p) => (
                    <Link key={p.slug} href={p.route} className={styles.pestana}>
                      {p.label}
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          </RadixDialog.Content>
        </RadixDialog.Portal>
      </RadixDialog.Root>
    </>
  );
}

'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CommandPaletteTrigger } from '@/features/command-palette/CommandPaletteTrigger';
import { NuevoMenu } from '@/features/nuevo/NuevoMenu';
import { ThemeToggle } from '@/features/theme-toggle/ThemeToggle';
import { useSession } from '@/shared/lib/api/session';
import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui';
import { ChevronDownIcon, LogOutIcon, SettingsIcon } from '@/shared/lib/icons';
import { Campana } from './Campana';
import styles from './Header.module.css';

/**
 * Barra superior: buscador (Ctrl+K), "+ Nuevo", tema, campana y perfil.
 * En el celular suma el isotipo (no hay barra lateral) y esconde el cambio
 * de tema, que sigue en el buscador.
 *
 * El bloque de perfil muestra al usuario autenticado real
 * (`useSession()`, feat/auth-mvp) — nunca "el usuario elegido" (ese
 * concepto, `ActorBar`, ya no existe). Notificaciones: ver `Campana`
 * (2026-11-17).
 */
export function Header() {
  const router = useRouter();
  const { usuario, logout } = useSession();

  function cerrarSesion() {
    logout();
    router.replace('/login');
  }

  return (
    <header className={styles.topbar}>
      <Link href="/" className={styles.marcaMovil} title="Ir al Inicio">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG de marca servido tal cual */}
        <img src="/brand/logo-mark-gold.svg" alt="Bancora Propiedades — Inicio" width={30} height={30} />
      </Link>

      <CommandPaletteTrigger />

      <NuevoMenu />

      <div className={styles.spacer} />

      <div className={styles.actions}>
        <span className={styles.soloEscritorio}>
          <ThemeToggle />
        </span>

        <Campana />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={styles.profileTrigger}>
              <Avatar name={usuario?.nombreCompleto ?? 'Invitado'} size="sm" />
              <span className={styles.who}>
                <b>{usuario?.nombreCompleto ?? 'Invitado'}</b>
                <small>{usuario ? formatearRol(usuario.rolAcceso) : 'Sin sesión iniciada'}</small>
              </span>
              <ChevronDownIcon />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>{usuario?.email ?? 'Cuenta'}</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => router.push('/plataforma/mi-cuenta')}>
              <SettingsIcon />
              Mi cuenta
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={cerrarSesion}>
              <LogOutIcon />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

/** `AccessRole` viene en minúscula/snake_case desde el backend (ej. "administracion_contable"). */
function formatearRol(rolAcceso: string): string {
  return rolAcceso
    .split('_')
    .map((palabra) => palabra.charAt(0).toUpperCase() + palabra.slice(1))
    .join(' ');
}

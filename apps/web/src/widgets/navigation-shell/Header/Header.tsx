'use client';

import { useRouter } from 'next/navigation';
import { CommandPaletteTrigger } from '@/features/command-palette/CommandPaletteTrigger';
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
  IconButton,
} from '@/shared/ui';
import { ChevronDownIcon, LogOutIcon, MenuIcon, SettingsIcon } from '@/shared/lib/icons';
import { Campana } from './Campana';
import styles from './Header.module.css';

export interface HeaderProps {
  onMobileMenuClick: () => void;
}

/**
 * Barra superior. El menú "hamburguesa" abre el drawer del riel solo en
 * mobile — el control de fijado en desktop vive dentro del propio riel
 * (ver Rail.tsx).
 *
 * El bloque de perfil muestra al usuario autenticado real
 * (`useSession()`, feat/auth-mvp) — nunca "el usuario elegido" (ese
 * concepto, `ActorBar`, ya no existe). Notificaciones: ver `Campana`
 * (2026-11-17).
 */
export function Header({ onMobileMenuClick }: HeaderProps) {
  const router = useRouter();
  const { usuario, logout } = useSession();

  function cerrarSesion() {
    logout();
    router.replace('/login');
  }

  return (
    <header className={styles.topbar}>
      <IconButton
        label="Abrir menú"
        className={styles.mobileOnly}
        onClick={onMobileMenuClick}
      >
        <MenuIcon />
      </IconButton>

      <CommandPaletteTrigger />

      <div className={styles.spacer} />

      <div className={styles.actions}>
        <ThemeToggle />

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

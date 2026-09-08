'use client';

import { CommandPaletteTrigger } from '@/features/command-palette/CommandPaletteTrigger';
import { ThemeToggle } from '@/features/theme-toggle/ThemeToggle';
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
import { BellIcon, ChevronDownIcon, LogOutIcon, MenuIcon, SettingsIcon } from '@/shared/lib/icons';
import styles from './Header.module.css';

export interface HeaderProps {
  onMobileMenuClick: () => void;
}

/**
 * Barra superior. El menú "hamburguesa" abre el drawer del riel solo en
 * mobile — el control de fijado en desktop vive dentro del propio riel
 * (ver Rail.tsx).
 *
 * Perfil y notificaciones muestran estado vacío/placeholder: no hay
 * autenticación real ni datos de negocio todavía (decisión de
 * arquitectura vigente — persistencia mínima).
 */
export function Header({ onMobileMenuClick }: HeaderProps) {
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

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton label="Notificaciones">
              <BellIcon />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent wide>
            <DropdownMenuLabel>Notificaciones</DropdownMenuLabel>
            <div
              style={{
                padding: '1.6rem 1rem',
                textAlign: 'center',
                color: 'var(--text-faint)',
                fontSize: '0.85rem',
              }}
            >
              Sin notificaciones todavía.
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={styles.profileTrigger}>
              <Avatar name="Invitado" size="sm" />
              <span className={styles.who}>
                <b>Invitado</b>
                <small>Sin sesión iniciada</small>
              </span>
              <ChevronDownIcon />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>Cuenta</DropdownMenuLabel>
            <DropdownMenuItem disabled>
              <SettingsIcon />
              Configuración
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>
              <LogOutIcon />
              Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

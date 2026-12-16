'use client';

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/shared/ui';
import { PlusIcon } from '@/shared/lib/icons';
import { useSession } from '@/shared/lib/api/session';
import { puedeVer } from '@/shared/config/domains';
import { ACCIONES_NUEVO, useCrearNuevo } from './nuevo';
import styles from './NuevoMenu.module.css';

/** Botón "+ Nuevo" del encabezado: crear cualquier cosa desde cualquier pantalla. */
export function NuevoMenu() {
  const crear = useCrearNuevo();
  const { roles } = useSession();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={styles.boton} aria-label="Crear nuevo">
          <PlusIcon aria-hidden />
          <span className={styles.texto}>Nuevo</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuLabel>Crear</DropdownMenuLabel>
        {ACCIONES_NUEVO.filter((a) => puedeVer(a.roles, roles)).map(({ tipo, label, icon: Icon }) => (
          <DropdownMenuItem key={tipo} onSelect={() => crear(tipo)}>
            <Icon />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

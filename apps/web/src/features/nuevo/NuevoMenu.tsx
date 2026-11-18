'use client';

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/shared/ui';
import { PlusIcon } from '@/shared/lib/icons';
import { ACCIONES_NUEVO, useCrearNuevo } from './nuevo';
import styles from './NuevoMenu.module.css';

/** Botón "+ Nuevo" del encabezado: crear cualquier cosa desde cualquier pantalla. */
export function NuevoMenu() {
  const crear = useCrearNuevo();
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
        {ACCIONES_NUEVO.map(({ tipo, label, icon: Icon }) => (
          <DropdownMenuItem key={tipo} onSelect={() => crear(tipo)}>
            <Icon />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

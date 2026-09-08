'use client';

import * as RadixDropdown from '@radix-ui/react-dropdown-menu';
import clsx from 'clsx';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import styles from './DropdownMenu.module.css';

export const DropdownMenu = RadixDropdown.Root;
export const DropdownMenuTrigger = RadixDropdown.Trigger;

export function DropdownMenuContent({
  className,
  wide = false,
  align = 'end',
  sideOffset = 8,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.Content> & { wide?: boolean }) {
  return (
    <RadixDropdown.Portal>
      <RadixDropdown.Content
        className={clsx(styles.content, wide && styles.wide, className)}
        align={align}
        sideOffset={sideOffset}
        {...props}
      />
    </RadixDropdown.Portal>
  );
}

export function DropdownMenuLabel({ children }: { children: ReactNode }) {
  return <div className={styles.label}>{children}</div>;
}

export function DropdownMenuItem({
  className,
  ...props
}: ComponentPropsWithoutRef<typeof RadixDropdown.Item>) {
  return <RadixDropdown.Item className={clsx(styles.item, className)} {...props} />;
}

export function DropdownMenuSeparator() {
  return <RadixDropdown.Separator className={styles.separator} />;
}

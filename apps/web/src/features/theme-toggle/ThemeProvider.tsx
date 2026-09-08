'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';

/**
 * Tema claro/oscuro vía atributo `data-theme` (coherente con los tokens
 * de shared/design-system, que se resuelven por `:root[data-theme="dark"]`).
 * Persistencia en localStorage a cargo de `next-themes`.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="data-theme" defaultTheme="light" enableSystem={false}>
      {children}
    </NextThemesProvider>
  );
}

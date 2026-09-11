import { CommandPaletteProvider } from '@/features/command-palette/CommandPaletteContext';
import { ThemeProvider } from '@/features/theme-toggle/ThemeProvider';
import { SessionProvider } from '@/shared/lib/api/session';
import { NavigationShell } from '@/widgets/navigation-shell/NavigationShell';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

// Orden de carga deliberado: primero los tokens neutros del Design
// System, después el archivo de marca que los sobrescribe (docs —
// decisión aprobada: "separar estrictamente Branding y Design System").
import '@/shared/design-system/tokens/system.css';
import '@/shared/design-system/branding/bancora.css';
import '@/shared/design-system/tokens/base.css';

export const metadata: Metadata = {
  title: 'Bancora Propiedades — Sistema de Gestión',
  description: 'ERP/CRM Inmobiliario — Bancora Propiedades',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Bancora Propiedades',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbf6ec' },
    { media: '(prefers-color-scheme: dark)', color: '#171613' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <SessionProvider>
            <CommandPaletteProvider>
              <NavigationShell>{children}</NavigationShell>
            </CommandPaletteProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

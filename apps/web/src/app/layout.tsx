import { Playfair_Display, Raleway, Source_Sans_3 } from 'next/font/google';
import clsx from 'clsx';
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

/**
 * Tipografías reales de marca (docs/00_5_PRODUCT_PHILOSOPHY.md — Raleway/
 * Source Sans Pro/Playfair Display) — hasta acá `bancora.css` las declaraba
 * pero nunca se cargaban en ningún lado, así que toda la app rendereaba en
 * el fallback de sistema. `next/font/google` las autohostea (sin llamada a
 * Google en runtime) y expone cada una como variable CSS que `bancora.css`
 * consume — cero cambios en el Design System, misma separación de siempre.
 *
 * "Source Sans Pro" ya no existe en el catálogo de Google Fonts (fue
 * renombrada) — se usa su sucesora directa "Source Sans 3", visualmente
 * la misma familia.
 */
const raleway = Raleway({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-raleway', display: 'swap' });
const sourceSans = Source_Sans_3({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-source-sans', display: 'swap' });
const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '700'],
  style: ['normal', 'italic'],
  variable: '--font-playfair',
  display: 'swap',
});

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
    <html lang="es" suppressHydrationWarning className={clsx(raleway.variable, sourceSans.variable, playfair.variable)}>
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

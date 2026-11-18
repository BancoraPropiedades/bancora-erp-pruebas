import localFont from 'next/font/local';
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
 * Source Sans Pro) — hasta acá `bancora.css` las declaraba pero nunca se
 * cargaban en ningún lado, así que toda la app rendereaba en el fallback
 * de sistema. `next/font` las sirve desde el propio dominio y expone cada
 * una como variable CSS que `bancora.css` consume — cero cambios en el
 * Design System, misma separación de siempre.
 *
 * 2026-10-10: pasan de `next/font/google` a `next/font/local` con los woff2
 * versionados en `./fonts/` (ver su README y licencias OFL). Con
 * `next/font/google` cada `next build` descargaba las fuentes de
 * fonts.googleapis.com y esa descarga fallaba de forma intermitente en CI.
 * Son los mismos archivos variables (subset latin) que bajaba antes.
 *
 * "Source Sans Pro" ya no existe en el catálogo de Google Fonts (fue
 * renombrada) — se usa su sucesora directa "Source Sans 3", visualmente
 * la misma familia.
 *
 * Revisión estética 2026-09-22: se retiró Playfair Display (era la única
 * fuente en cursiva de la app) — dos familias rectas en vez de tres.
 */
const raleway = localFont({
  src: './fonts/Raleway-latin.woff2',
  weight: '500 800',
  style: 'normal',
  variable: '--font-raleway',
  display: 'swap',
});
const sourceSans = localFont({
  src: './fonts/SourceSans3-latin.woff2',
  weight: '400 700',
  style: 'normal',
  variable: '--font-source-sans',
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
  // La barra inferior del celular respeta el borde redondeado y la barra de gestos (env(safe-area-inset-bottom)).
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eae9e5' },
    { media: '(prefers-color-scheme: dark)', color: '#171613' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning className={clsx(raleway.variable, sourceSans.variable)}>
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

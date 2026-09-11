import type { ReactNode } from 'react';

/**
 * Workspace Operación Inmobiliaria — Propiedades y Ofertas
 * (docs/01_5_DOMAIN_MODEL.md v1.4). La identidad de quien escribe viene de
 * la sesión real (`useSession()`, feat/auth-mvp) — ya no hace falta
 * envolver el Workspace en nada acá.
 */
export default function OperacionInmobiliariaLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

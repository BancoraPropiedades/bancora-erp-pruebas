'use client';

import type { ReactNode } from 'react';
import { ActorProvider } from '@/shared/lib/api/actor';
import { ActorBar } from '@/shared/ui';

/**
 * Workspace Operación Inmobiliaria — Propiedades y Ofertas
 * (docs/01_5_DOMAIN_MODEL.md v1.4). Mismo mecanismo "actuando como" que en
 * Comercial (ver `shared/lib/api/actor.tsx`): acá también hay escrituras
 * (crear/editar Oferta, finalizar vigencia).
 */
export default function OperacionInmobiliariaLayout({ children }: { children: ReactNode }) {
  return (
    <ActorProvider>
      <ActorBar />
      {children}
    </ActorProvider>
  );
}

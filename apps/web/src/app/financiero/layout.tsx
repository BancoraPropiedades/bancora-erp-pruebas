'use client';

import type { ReactNode } from 'react';
import { ActorProvider } from '@/shared/lib/api/actor';
import { ActorBar } from '@/shared/ui';

/**
 * Workspace Financiero — Slice 1: Cartera + Movimiento Financiero
 * (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md). Mismo mecanismo "actuando
 * como" que en Comercial/Operación Inmobiliaria (`shared/lib/api/actor.tsx`)
 * — acá también hay escrituras (crear Cartera, registrar Movimientos).
 */
export default function FinancieroLayout({ children }: { children: ReactNode }) {
  return (
    <ActorProvider>
      <ActorBar />
      {children}
    </ActorProvider>
  );
}

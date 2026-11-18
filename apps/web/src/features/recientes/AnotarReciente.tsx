'use client';

import { useSession } from '@/shared/lib/api/session';
import { useAnotarReciente, type Reciente } from './recientes';

/** Se pone en la ficha (página de servidor) para que quede en "Vistos recientemente". No muestra nada. */
export function AnotarReciente(props: Reciente) {
  const { usuario } = useSession();
  useAnotarReciente(usuario?.id, props);
  return null;
}

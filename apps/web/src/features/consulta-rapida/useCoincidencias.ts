'use client';

import { useEffect, useState } from 'react';
import { apiGet } from '@/shared/lib/api/client';

export interface Coincidencia {
  id: string;
  titulo: string;
  detalle: string;
}

/** Mientras se escribe el teléfono (o el nombre): ¿ya está cargada esa persona? Hasta 3 contactos. */
export function useCoincidencias(
  telefono: string,
  nombre: string,
  activo: boolean,
): Coincidencia[] {
  const [coincidencias, setCoincidencias] = useState<Coincidencia[]>([]);
  useEffect(() => {
    if (!activo) {
      setCoincidencias([]);
      return;
    }
    const digitos = telefono.replace(/\D/g, '');
    const texto = digitos.length >= 6 ? digitos : nombre.trim().length >= 3 ? nombre.trim() : '';
    if (!texto) {
      setCoincidencias([]);
      return;
    }
    let vigente = true;
    const timer = setTimeout(() => {
      apiGet<{ resultados: (Coincidencia & { grupo: string })[] }>(
        `/busqueda?q=${encodeURIComponent(texto)}`,
      )
        .then(
          (r) =>
            vigente &&
            setCoincidencias(r.resultados.filter((x) => x.grupo === 'contactos').slice(0, 3)),
        )
        .catch(() => vigente && setCoincidencias([]));
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [telefono, nombre, activo]);
  return coincidencias;
}

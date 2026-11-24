'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Borrador de lo que se va cargando mientras se habla con alguien
 * (2026-11-18, pedido del usuario: "crear la consulta a medida que voy
 * hablando"). Cada cambio queda guardado en este navegador; si el diálogo
 * se cierra sin querer, al volver a abrirlo está todo como estaba. Se borra
 * al guardar o con "Empezar de cero".
 */
export function useBorrador<T>(
  clave: string | null,
  valor: T,
  /** Devolver `false` = no usar el borrador guardado (se pisa con lo nuevo). */
  restaurar: (guardado: T) => void | false,
  activo: boolean,
  /** Nada escrito todavía: no se guarda (y si había borrador, se borra). */
  vacio: boolean,
) {
  const [recuperado, setRecuperado] = useState(false);
  const restaurarRef = useRef(restaurar);
  restaurarRef.current = restaurar;
  const listo = useRef(false);

  // Al abrir: si había un borrador, se recupera.
  useEffect(() => {
    listo.current = false;
    setRecuperado(false);
    if (!activo || !clave) return;
    try {
      const crudo = window.localStorage.getItem(clave);
      if (crudo) {
        if (restaurarRef.current(JSON.parse(crudo) as T) !== false) setRecuperado(true);
      }
    } catch {
      // Sin almacenamiento disponible: se sigue sin borrador.
    }
    listo.current = true;
  }, [clave, activo]);

  // Cada cambio se guarda (un instante después, para no escribir en cada tecla).
  useEffect(() => {
    if (!activo || !clave || !listo.current) return;
    const t = setTimeout(() => {
      try {
        if (vacio) window.localStorage.removeItem(clave);
        else window.localStorage.setItem(clave, JSON.stringify(valor));
      } catch {
        // Ídem.
      }
    }, 300);
    return () => clearTimeout(t);
  }, [clave, valor, activo, vacio]);

  const descartar = useCallback(() => {
    setRecuperado(false);
    if (!clave) return;
    try {
      window.localStorage.removeItem(clave);
    } catch {
      // Ídem.
    }
  }, [clave]);

  return { recuperado, descartar };
}

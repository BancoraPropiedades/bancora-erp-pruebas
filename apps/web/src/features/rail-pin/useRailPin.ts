'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'bancora-rail-pinned';

/** Fija el riel de navegación expandido, persistido entre sesiones. */
export function useRailPin() {
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    setPinned(localStorage.getItem(STORAGE_KEY) === '1');
  }, []);

  const toggle = useCallback(() => {
    setPinned((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  return { pinned, toggle };
}

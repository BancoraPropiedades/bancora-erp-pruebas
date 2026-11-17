'use client';

import { SearchIcon } from '@/shared/lib/icons';
import { useCommandPalette } from './CommandPaletteContext';
import styles from './CommandPaletteTrigger.module.css';

export function CommandPaletteTrigger() {
  const { setOpen } = useCommandPalette();
  return (
    <button type="button" className={styles.trigger} onClick={() => setOpen(true)}>
      <SearchIcon />
      <span className={styles.text}>Buscar en todo el sistema…</span>
      <kbd className={styles.kbd}>Ctrl K</kbd>
    </button>
  );
}

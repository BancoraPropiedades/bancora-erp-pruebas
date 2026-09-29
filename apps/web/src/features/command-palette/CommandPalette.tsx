'use client';

import * as RadixDialog from '@radix-ui/react-dialog';
import { DOMAIN_NAV_ITEMS, HOME_NAV_ITEM, REPORTS_NAV_ITEM, type DomainNavItem } from '@/shared/config/domains';
import { MoonIcon, SearchIcon, SunIcon } from '@/shared/lib/icons';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ComponentType, type SVGProps } from 'react';
import styles from './CommandPalette.module.css';

interface Command {
  id: string;
  label: string;
  type: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  run: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Command Palette de navegación (docs/00_5_PRODUCT_PHILOSOPHY.md §11).
 *
 * En esta entrega solo indexa páginas (los 5 dominios + Reportes) y el
 * cambio de tema — no hay entidades de negocio todavía que buscar. La
 * lista de comandos se ampliará con Contactos, Propiedades, etc. a
 * medida que existan.
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const navCommands: Command[] = useMemo(
    () =>
      [HOME_NAV_ITEM, ...DOMAIN_NAV_ITEMS, REPORTS_NAV_ITEM].map((item: DomainNavItem) => ({
        id: `nav-${item.slug}`,
        label: item.label,
        type: 'Ir a',
        icon: item.icon,
        run: () => router.push(item.route),
      })),
    [router],
  );

  const themeCommand: Command = useMemo(
    () => ({
      id: 'toggle-theme',
      label: resolvedTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro',
      type: 'Acción',
      icon: resolvedTheme === 'dark' ? SunIcon : MoonIcon,
      run: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
    }),
    [resolvedTheme, setTheme],
  );

  const allCommands = useMemo(() => [...navCommands, themeCommand], [navCommands, themeCommand]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allCommands;
    return allCommands.filter((cmd) => cmd.label.toLowerCase().includes(q));
  }, [allCommands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  function execute(index: number) {
    const cmd = filtered[index];
    if (!cmd) return;
    cmd.run();
    onOpenChange(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      execute(activeIndex);
    }
  }

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={styles.overlay}>
          <RadixDialog.Content className={styles.box} aria-describedby={undefined}>
            <RadixDialog.Title className="visually-hidden">Paleta de comandos</RadixDialog.Title>
            <div className={styles.inputRow}>
              <SearchIcon />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Buscar páginas o ejecutar una acción..."
                autoComplete="off"
              />
              <kbd>Esc</kbd>
            </div>
            <div className={styles.list}>
              {filtered.length ? (
                filtered.map((cmd, index) => {
                  const Icon = cmd.icon;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      className={`${styles.item} ${index === activeIndex ? styles.active : ''}`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => execute(index)}
                    >
                      <span className={styles.itemIcon}>
                        <Icon />
                      </span>
                      <span className={styles.itemText}>{cmd.label}</span>
                      <span className={styles.itemType}>{cmd.type}</span>
                    </button>
                  );
                })
              ) : (
                <div className={styles.empty}>Sin resultados para &quot;{query}&quot;</div>
              )}
            </div>
          </RadixDialog.Content>
        </RadixDialog.Overlay>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

import { Slot } from '@radix-ui/react-slot';
import clsx from 'clsx';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Botón que solo contiene un ícono (padding cuadrado, sin texto). */
  iconOnly?: boolean;
  /** Ocupa el 100% del ancho disponible. */
  block?: boolean;
  /** Renderiza el componente hijo en vez de un `<button>` (patrón Radix `asChild`). */
  asChild?: boolean;
}

/**
 * Botón base del Design System. No conoce la marca — su apariencia
 * depende enteramente de los tokens semánticos (`--accent`, `--danger`,
 * etc.) definidos en `shared/design-system`.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'secondary',
      size = 'md',
      iconOnly = false,
      block = false,
      asChild = false,
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={clsx(
          styles.button,
          styles[variant],
          styles[size],
          iconOnly && styles.iconOnly,
          block && styles.block,
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

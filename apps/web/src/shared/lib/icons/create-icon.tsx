import { forwardRef, type SVGProps } from 'react';

/**
 * Fábrica de íconos: mismo estilo de trazo en todo el sistema
 * (docs/00_5_PRODUCT_PHILOSOPHY.md §3.5 — iconografía consistente).
 * Recibe el contenido interno (paths/circles) de un ícono 24x24 estilo
 * "feather" y devuelve un componente React listo para usar.
 */
export function createIcon(paths: string, displayName: string) {
  const Icon = forwardRef<SVGSVGElement, SVGProps<SVGSVGElement>>((props, ref) => (
    <svg
      ref={ref}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: paths }}
      {...props}
    />
  ));
  Icon.displayName = displayName;
  return Icon;
}

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marca un endpoint como públicamente accesible, sin autenticación.
 *
 * Por defecto toda la API es privada (docs/01_SYSTEM_ARCHITECTURE.md §15.7)
 * — el acceso público es siempre una excepción explícita y visible en el
 * propio controller, nunca el estado inicial de un endpoint nuevo.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

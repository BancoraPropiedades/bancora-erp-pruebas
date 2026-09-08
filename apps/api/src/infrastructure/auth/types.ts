/**
 * Forma del payload firmado dentro de un access token JWT.
 *
 * No depende de ninguna tabla de Usuario (no existe todavía). El login
 * real que emite este token se implementará junto con el dominio
 * Plataforma; este tipo fija de antemano el contrato que ese login
 * deberá cumplir.
 */
export interface JwtPayload {
  /** Identidad del Usuario (subject del token). */
  sub: string;
  email: string;
  /** Roles de acceso (docs/00_PROJECT_VISION.md §5.1) — no confundir con roles de Contacto. */
  roles: string[];
}

/** Usuario autenticado tal como queda disponible en el request (`@CurrentUser()`). */
export type AuthenticatedUser = JwtPayload;

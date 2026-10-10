/**
 * Forma del payload firmado dentro de un access token JWT. Deliberadamente
 * mínimo — nunca lleva `nombreCompleto` ni ningún otro dato mutable del
 * Usuario, solo lo estrictamente necesario para identificar y autorizar.
 */
export interface JwtPayload {
  /** Identidad del Usuario (subject del token). */
  sub: string;
  email: string;
  /** Roles de acceso (docs/00_PROJECT_VISION.md §5.1) — no confundir con roles de Contacto. */
  roles: string[];
}

/**
 * Usuario autenticado tal como queda disponible en el request
 * (`@CurrentUser()`/`@CurrentUserId()`). Superset de `JwtPayload`:
 * `JwtStrategy.validate()` ya consulta el Usuario real en cada request
 * (feat/auth-mvp) para verificar que siga activo, así que enriquecerlo
 * con `nombreCompleto` acá es gratis — no agrega una consulta nueva — y
 * evita que `GET /auth/me` necesite volver a pedirlo.
 */
export interface AuthenticatedUser extends JwtPayload {
  nombreCompleto: string;
  /** Contraseña temporal (panel de Usuarios): la web obliga a cambiarla. */
  debeCambiarPassword: boolean;
}

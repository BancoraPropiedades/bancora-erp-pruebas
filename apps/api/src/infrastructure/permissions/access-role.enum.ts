/**
 * Roles de acceso (docs/00_PROJECT_VISION.md §5.1) — distintos de los
 * roles de Contacto (docs/00_PROJECT_VISION.md §5.2). Definen qué puede
 * hacer una persona *dentro del sistema*, no qué relación de negocio
 * tiene con la inmobiliaria.
 *
 * Lista provisoria: la matriz de permisos definitiva por módulo se
 * gobernará como catálogo (docs/00_6_DATA_PHILOSOPHY.md §16) cuando se
 * diseñe el dominio Plataforma.
 */
export enum AccessRole {
  ADMINISTRADOR = 'administrador',
  AGENTE = 'agente',
  ADMINISTRACION_CONTABLE = 'administracion_contable',
}

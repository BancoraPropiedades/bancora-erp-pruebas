/**
 * Forma conceptual de un evento de auditoría de negocio, alineada con
 * docs/00_6_DATA_PHILOSOPHY.md §13 y docs/01_5_DOMAIN_MODEL.md §2 (Registro
 * de Auditoría). Independiente de cómo se persista.
 */
export interface AuditEvent {
  /** Identificador del actor que originó el cambio (usuario o proceso). */
  actorId: string;
  /** Tipo de actor: una persona autenticada o un proceso del sistema (jobs, migraciones). */
  actorType: 'user' | 'system';
  /** Acción de negocio realizada, en lenguaje del dominio (ej. "contacto.creado"). */
  action: string;
  /** Tipo de entidad afectada (ej. "Contacto"). */
  entityType: string;
  /** Identidad de la entidad afectada. */
  entityId: string;
  /** Valor anterior relevante, si corresponde (nunca para altas). */
  before?: Record<string, unknown>;
  /** Valor nuevo relevante, si corresponde. */
  after?: Record<string, unknown>;
  /** Momento en que ocurrió el cambio. */
  occurredAt: Date;
}

import { Injectable } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AccionAuditoria, Prisma } from '@prisma/client';
import type { AuditEvent } from './audit-event.interface';

/**
 * Servicio de Auditoría de negocio.
 *
 * (Etapa 3, CRM) Cumple lo que este mismo archivo ya anticipaba: ahora que
 * existe la tabla `auditoria` (docs/02_DATABASE_DESIGN.md §19, ampliada
 * v1.2 §29.5), `record()` persiste de verdad — el contrato público no
 * cambió, tal como estaba previsto, así que ningún módulo que ya llamaba
 * a `record()` necesitó modificarse. Se conserva además el log técnico
 * (Pino) como traza operativa de bajo nivel, sin que sea la fuente de
 * verdad — la fuente de verdad de negocio es la tabla `auditoria`
 * (docs/01_SYSTEM_ARCHITECTURE.md §14).
 *
 * `record()` no relanza si falla la escritura de auditoría: una falla al
 * auditar no debe tumbar la operación de negocio que la originó, pero sí
 * queda registrada en el log técnico para poder detectarla.
 */
@Injectable()
export class AuditService {
  constructor(
    @InjectPinoLogger(AuditService.name) private readonly logger: PinoLogger,
    private readonly prisma: PrismaService,
  ) {}

  record(event: AuditEvent): void {
    this.logger.info({ audit: event }, `[auditoría] ${event.action}`);
    this.prisma.auditoria
      .create({
        data: {
          entidadTipo: event.entityType,
          entidadId: event.entityId,
          dominio: event.action.split('.')[0] ?? event.entityType,
          accion: mapearAccion(event.action),
          valorAnterior: (event.before ?? undefined) as Prisma.InputJsonValue | undefined,
          valorNuevo: (event.after ?? undefined) as Prisma.InputJsonValue | undefined,
          usuarioId: event.actorId,
          ocurridoEn: event.occurredAt,
        },
      })
      .catch((error: unknown) => {
        this.logger.error({ err: error, audit: event }, 'No se pudo persistir el registro de auditoría.');
      });
  }
}

/**
 * `AuditEvent.action` es lenguaje de dominio libre (ej. "lead.creado",
 * "titularidad.creada"); la columna `accion` de `auditoria` es el enum
 * estructural CRUD+lectura (docs/02_DATABASE_DESIGN.md §19). Se infiere
 * por convención de sufijo del propio nombre de la acción
 * (".creado"/".creada"/".eliminado"/".eliminada"/".leido"/".leida", el
 * resto se trata como actualización) — ambos géneros gramaticales porque
 * el nombre de la entidad en español no siempre concuerda en masculino
 * (ej. "oferta.creada", "consulta.creada", "titularidad.creada"; corregido
 * en el vertical slice — antes solo se reconocía el sufijo masculino y
 * estas quedaban mal categorizadas como UPDATE). "activado" también cuenta
 * como creación: para Alquiler, activar ES el evento de creación del
 * registro (docs/01_5_DOMAIN_MODEL.md §6), no una transición sobre una
 * fila ya existente.
 */
function mapearAccion(action: string): AccionAuditoria {
  if (action.endsWith('.leido') || action.endsWith('.leida') || action.endsWith('.read')) return AccionAuditoria.READ;
  if (action.endsWith('.eliminado') || action.endsWith('.eliminada') || action.endsWith('.deleted')) return AccionAuditoria.DELETE;
  if (action.endsWith('.creado') || action.endsWith('.creada') || action.endsWith('.created') || action.endsWith('.activado')) {
    return AccionAuditoria.CREATE;
  }
  return AccionAuditoria.UPDATE;
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';

/**
 * Caso de uso: lectura de Conversación/Mensaje (docs/02_DATABASE_DESIGN.md
 * §29.3-29.4). Sin alta manual ni edición/eliminación de Mensaje desde acá
 * a propósito: es append-only, y la carga real es el pipeline de
 * importación (fuera de alcance de esta etapa) — lo que existe hoy en esta
 * capa es exclusivamente de lectura.
 *
 * `obtener()` y `listarMensajes()` registran auditoría de lectura
 * (docs/02_DATABASE_DESIGN.md §29.5, `auditoria.accion = 'READ'` acotado a
 * Conversación/Mensaje) — siempre con el Usuario que leyó: desde
 * 2026-09-24 los endpoints exigen sesión (antes eran `@Public()` y la
 * lectura anónima no se podía atribuir).
 */
@Injectable()
export class ConversacionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listarPorContacto(contactoId: string) {
    return this.prisma.conversacion.findMany({
      where: { contactoId },
      include: { canal: true, _count: { select: { mensajes: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async obtener(id: string, actorId: string) {
    const conversacion = await this.prisma.conversacion.findUnique({
      where: { id },
      include: { contacto: true, canal: true, _count: { select: { mensajes: true } } },
    });
    if (!conversacion) throw new NotFoundException(`Conversación ${id} no existe.`);
    // entityType en minúscula porque `auditoria` restringe accion=READ a
    // entidad_tipo IN ('conversacion','mensaje') (constraint agregada a
    // mano en la migración, docs/02_DATABASE_DESIGN.md §29.5) — y el
    // sufijo ".leido" es el que `AuditService.mapearAccion` reconoce
    // como READ (no ".leida").
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'conversacion.leido',
      entityType: 'conversacion',
      entityId: id,
      occurredAt: new Date(),
    });
    return conversacion;
  }

  async listarMensajes(conversacionId: string, actorId: string) {
    const conversacion = await this.prisma.conversacion.findUnique({
      where: { id: conversacionId },
    });
    if (!conversacion) throw new NotFoundException(`Conversación ${conversacionId} no existe.`);
    const mensajes = await this.prisma.mensaje.findMany({
      where: { conversacionId },
      include: { tipoAdjunto: true },
      orderBy: { fechaHora: 'asc' },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'mensaje.leido',
      entityType: 'conversacion',
      entityId: conversacionId,
      after: { cantidad: mensajes.length },
      occurredAt: new Date(),
    });
    return mensajes;
  }
}

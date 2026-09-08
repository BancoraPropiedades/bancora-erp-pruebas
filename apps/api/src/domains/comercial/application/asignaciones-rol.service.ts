import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import type { CrearAsignacionRolDto } from '../infrastructure/dto/crear-asignacion-rol.dto';

/**
 * Caso de uso: ciclo de vida de Asignación de Rol (docs/01_5_DOMAIN_MODEL.md
 * §2, §6; docs/02_DATABASE_DESIGN.md §5 "asignaciones_rol"). Distinta del
 * Rol de acceso de Usuario — no se mezclan responsabilidades.
 */
@Injectable()
export class AsignacionesRolService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  listar(filtros: { contactoId?: string; soloVigentes?: boolean }) {
    return this.prisma.asignacionRol.findMany({
      where: {
        contactoId: filtros.contactoId,
        vigenteHasta: filtros.soloVigentes ? null : undefined,
      },
      include: { rol: true, contacto: true },
      orderBy: { vigenteDesde: 'desc' },
    });
  }

  /** Resuelve el id de una Asignación de Rol vigente de un Contacto para un código de rol dado, o `null` si no existe — usado por TitularidadesService/ContratosService para validar reglas de negocio sin duplicar la consulta. */
  async obtenerVigente(contactoId: string, rolCodigo: string, enFecha?: Date) {
    const rol = await this.prisma.catalogoValor.findFirst({
      where: { codigo: rolCodigo, catalogoTipo: { codigo: CATALOGO_TIPOS.ROL_CONTACTO } },
    });
    if (!rol) return null;
    return this.prisma.asignacionRol.findFirst({
      where: {
        contactoId,
        rolId: rol.id,
        vigenteDesde: enFecha ? { lte: enFecha } : undefined,
        OR: enFecha ? [{ vigenteHasta: null }, { vigenteHasta: { gte: enFecha } }] : [{ vigenteHasta: null }],
      },
    });
  }

  async crear(dto: CrearAsignacionRolDto, actorId: string) {
    const contacto = await this.prisma.contacto.findUnique({ where: { id: dto.contactoId } });
    if (!contacto || contacto.deletedAt) throw new NotFoundException(`Contacto ${dto.contactoId} no existe.`);

    const rolId = await this.catalogos.obtenerId(CATALOGO_TIPOS.ROL_CONTACTO, dto.rolCodigo);
    const vigenteDesde = dto.vigenteDesde ? new Date(dto.vigenteDesde) : new Date();

    const vigente = await this.obtenerVigente(dto.contactoId, dto.rolCodigo);
    if (vigente) {
      throw new BadRequestException(
        `El Contacto ya tiene una Asignación de Rol "${dto.rolCodigo}" vigente (id ${vigente.id}) — cerrala antes de crear una nueva, en vez de duplicarla.`,
      );
    }

    const asignacion = await this.prisma.asignacionRol.create({
      data: { contactoId: dto.contactoId, rolId, vigenteDesde, createdBy: actorId, updatedBy: actorId },
      include: { rol: true, contacto: true },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'asignacion_rol.creada',
      entityType: 'AsignacionRol',
      entityId: asignacion.id,
      after: { contactoId: dto.contactoId, rol: dto.rolCodigo, vigenteDesde },
      occurredAt: new Date(),
    });
    return asignacion;
  }

  async cerrar(id: string, actorId: string) {
    const asignacion = await this.prisma.asignacionRol.findUnique({ where: { id } });
    if (!asignacion) throw new NotFoundException(`Asignación de Rol ${id} no existe.`);
    if (asignacion.vigenteHasta) throw new BadRequestException('Esta Asignación de Rol ya está cerrada.');

    const actualizada = await this.prisma.asignacionRol.update({
      where: { id },
      data: { vigenteHasta: new Date(), updatedBy: actorId },
      include: { rol: true, contacto: true },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'asignacion_rol.cerrada',
      entityType: 'AsignacionRol',
      entityId: id,
      after: { vigenteHasta: actualizada.vigenteHasta },
      occurredAt: new Date(),
    });
    return actualizada;
  }
}

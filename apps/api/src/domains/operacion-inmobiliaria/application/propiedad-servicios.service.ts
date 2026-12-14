import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import type { ActualizarPropiedadServicioDto, CrearPropiedadServicioDto } from '../infrastructure/dto/propiedad-servicio.dto';

const CAMPOS = ['empresa', 'numeroCuenta', 'titular', 'observaciones'] as const;

/**
 * Servicios y cuentas de la Propiedad (2026-12-14, pedido del usuario): para
 * pasárselos al cliente con sus números. Se leen con la ficha de la Propiedad.
 */
@Injectable()
export class PropiedadServiciosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async crear(propiedadId: string, dto: CrearPropiedadServicioDto, actorId: string) {
    const propiedad = await this.prisma.propiedad.findFirst({ where: { id: propiedadId, deletedAt: null }, select: { id: true } });
    if (!propiedad) throw new NotFoundException(`Propiedad ${propiedadId} no existe.`);
    const servicio = await this.prisma.propiedadServicio.create({
      data: { ...this.datos(dto), servicio: dto.servicio.trim(), propiedadId, createdBy: actorId, updatedBy: actorId },
    });
    this.auditar('propiedad.servicio_agregado', propiedadId, actorId, undefined, servicio);
    return servicio;
  }

  async actualizar(propiedadId: string, id: string, dto: ActualizarPropiedadServicioDto, actorId: string) {
    const antes = await this.obtener(propiedadId, id);
    if (dto.servicio === null) throw new BadRequestException('Indicá qué servicio es.');
    const servicio = await this.prisma.propiedadServicio.update({
      where: { id },
      data: { ...this.datos(dto), servicio: dto.servicio?.trim(), updatedBy: actorId },
    });
    this.auditar('propiedad.servicio_editado', propiedadId, actorId, antes, servicio);
    return servicio;
  }

  async eliminar(propiedadId: string, id: string, actorId: string) {
    const antes = await this.obtener(propiedadId, id);
    await this.prisma.propiedadServicio.delete({ where: { id } });
    this.auditar('propiedad.servicio_eliminado', propiedadId, actorId, antes, undefined);
  }

  private async obtener(propiedadId: string, id: string) {
    const servicio = await this.prisma.propiedadServicio.findFirst({ where: { id, propiedadId } });
    if (!servicio) throw new NotFoundException('Ese servicio ya no está cargado: recargá la página.');
    return servicio;
  }

  private datos(dto: ActualizarPropiedadServicioDto) {
    return Object.fromEntries(CAMPOS.filter((c) => dto[c] !== undefined).map((c) => [c, dto[c]?.trim() || null]));
  }

  private auditar(action: string, propiedadId: string, actorId: string, antes?: object, despues?: object) {
    this.audit.record({
      actorId,
      actorType: 'user',
      action,
      entityType: 'Propiedad',
      entityId: propiedadId,
      before: antes ? { ...antes } : undefined,
      after: despues ? { ...despues } : undefined,
      occurredAt: new Date(),
    });
  }
}

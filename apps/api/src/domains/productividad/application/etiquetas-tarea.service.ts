import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import type { ActualizarEtiquetaTareaDto, CrearEtiquetaTareaDto } from '../infrastructure/dto/etiqueta-tarea.dto';

const SELECT_ETIQUETA = {
  id: true,
  nombre: true,
  color: true,
  descripcion: true,
  archivadaAt: true,
  _count: { select: { tareas: true } },
} as const;

/**
 * Caso de uso: catálogo de Etiquetas de Tarea (2026-10-07). Compartido por
 * todo el equipo; lo gestiona el administrador. Archivar en vez de borrar:
 * las Tareas conservan el vínculo y la etiqueta vuelve si se restaura.
 */
@Injectable()
export class EtiquetasTareaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listar(incluirArchivadas = false) {
    return this.prisma.etiquetaTarea.findMany({
      where: incluirArchivadas ? {} : { archivadaAt: null },
      select: SELECT_ETIQUETA,
      orderBy: { nombre: 'asc' },
    });
  }

  async crear(dto: CrearEtiquetaTareaDto, actorId: string) {
    const nombre = dto.nombre.trim();
    const existente = await this.buscarPorNombre(nombre);
    if (existente && !existente.archivadaAt) {
      throw new ConflictException(`Ya existe la etiqueta "${existente.nombre}".`);
    }
    // Recrear una etiqueta archivada la restaura (el nombre es único).
    const etiqueta = existente
      ? await this.prisma.etiquetaTarea.update({
          where: { id: existente.id },
          data: { nombre, color: dto.color.toLowerCase(), descripcion: dto.descripcion?.trim() || null, archivadaAt: null, updatedBy: actorId },
          select: SELECT_ETIQUETA,
        })
      : await this.prisma.etiquetaTarea.create({
          data: { nombre, color: dto.color.toLowerCase(), descripcion: dto.descripcion?.trim() || null, createdBy: actorId, updatedBy: actorId },
          select: SELECT_ETIQUETA,
        });
    this.registrar(existente ? 'etiqueta_tarea.restaurada' : 'etiqueta_tarea.creada', etiqueta.id, { nombre, color: etiqueta.color }, actorId);
    return etiqueta;
  }

  async actualizar(id: string, dto: ActualizarEtiquetaTareaDto, actorId: string) {
    await this.obtener(id);
    const nombre = dto.nombre?.trim();
    if (nombre) {
      const otra = await this.buscarPorNombre(nombre);
      if (otra && otra.id !== id) throw new ConflictException(`Ya existe la etiqueta "${otra.nombre}".`);
    }
    const etiqueta = await this.prisma.etiquetaTarea.update({
      where: { id },
      data: {
        nombre,
        color: dto.color?.toLowerCase(),
        descripcion: dto.descripcion === null ? null : dto.descripcion?.trim() || undefined,
        updatedBy: actorId,
      },
      select: SELECT_ETIQUETA,
    });
    this.registrar('etiqueta_tarea.actualizada', id, { ...dto }, actorId);
    return etiqueta;
  }

  async archivar(id: string, actorId: string) {
    await this.obtener(id);
    const etiqueta = await this.prisma.etiquetaTarea.update({
      where: { id },
      data: { archivadaAt: new Date(), updatedBy: actorId },
      select: SELECT_ETIQUETA,
    });
    this.registrar('etiqueta_tarea.archivada', id, { nombre: etiqueta.nombre }, actorId);
    return etiqueta;
  }

  /** Valida que todas existan y estén activas; para asignarlas a una Tarea. */
  async validarActivas(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const activas = await this.prisma.etiquetaTarea.count({ where: { id: { in: ids }, archivadaAt: null } });
    if (activas !== ids.length) throw new BadRequestException('Alguna de las etiquetas no existe o está archivada.');
  }

  private async obtener(id: string) {
    const etiqueta = await this.prisma.etiquetaTarea.findUnique({ where: { id } });
    if (!etiqueta) throw new NotFoundException(`Etiqueta ${id} no existe.`);
    return etiqueta;
  }

  private buscarPorNombre(nombre: string) {
    return this.prisma.etiquetaTarea.findFirst({ where: { nombre: { equals: nombre, mode: 'insensitive' } } });
  }

  private registrar(action: string, entityId: string, after: Record<string, unknown>, actorId: string) {
    this.audit.record({ actorId, actorType: 'user', action, entityType: 'EtiquetaTarea', entityId, after, occurredAt: new Date() });
  }
}

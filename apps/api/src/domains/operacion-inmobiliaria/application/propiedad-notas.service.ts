import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';

const SELECT_NOTA = {
  id: true,
  tipo: true,
  texto: true,
  estadoAnterior: true,
  estadoNuevo: true,
  createdAt: true,
  autor: { select: { id: true, nombreCompleto: true } },
} as const;

/**
 * Caso de uso: bitácora de la Propiedad (2026-10-10). Notas inmutables: no
 * hay edición ni borrado (decisión del usuario). Los cambios de estado
 * escriben su propia nota desde `PropiedadesService.cambiarEstado`.
 */
@Injectable()
export class PropiedadNotasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listar(propiedadId: string) {
    await this.existe(propiedadId);
    return this.prisma.propiedadNota.findMany({
      where: { propiedadId },
      select: SELECT_NOTA,
      orderBy: { createdAt: 'desc' },
    });
  }

  async crear(propiedadId: string, texto: string, actorId: string) {
    await this.existe(propiedadId);
    const nota = await this.prisma.propiedadNota.create({
      data: { propiedadId, texto: texto.trim(), autorId: actorId },
      select: SELECT_NOTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad.nota_agregada',
      entityType: 'Propiedad',
      entityId: propiedadId,
      after: { notaId: nota.id },
      occurredAt: new Date(),
    });
    return nota;
  }

  private async existe(propiedadId: string) {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: propiedadId }, select: { id: true } });
    if (!propiedad) throw new NotFoundException(`Propiedad ${propiedadId} no existe.`);
  }
}

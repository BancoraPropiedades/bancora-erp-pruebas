import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { TipoEntidadRevisada, TipoNotaPropiedad } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { camposCambiados, RevisionesService } from '@domains/plataforma/application/revisiones.service';

const SELECT_NOTA = {
  id: true,
  tipo: true,
  texto: true,
  estadoAnterior: true,
  estadoNuevo: true,
  createdAt: true,
  editadaAt: true,
  autor: { select: { id: true, nombreCompleto: true } },
} as const;

/**
 * Caso de uso: bitácora de la Propiedad (2026-10-10). Los cambios de estado
 * escriben su propia nota desde `PropiedadesService.cambiarEstado`. Sin
 * borrado. Desde 2026-11-12 (fase 5 del plan de mejoras) el autor puede
 * corregir su nota manual; la versión anterior queda en el historial. Las
 * notas de cambio de estado no se editan.
 */
@Injectable()
export class PropiedadNotasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly revisiones: RevisionesService,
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

  async editar(propiedadId: string, notaId: string, texto: string, actorId: string) {
    const nota = await this.prisma.propiedadNota.findUnique({ where: { id: notaId } });
    if (!nota || nota.propiedadId !== propiedadId) throw new NotFoundException(`Nota ${notaId} no existe.`);
    if (nota.tipo !== TipoNotaPropiedad.NOTA) {
      throw new BadRequestException('La nota de un cambio de estado no se edita: agregá una nota nueva con la aclaración.');
    }
    this.revisiones.exigirAutor(nota.autorId, actorId, 'esta nota');
    const nuevo = texto.trim();
    const cambios = camposCambiados({ texto: nota.texto }, { texto: nuevo });
    if (cambios.length === 0) return this.prisma.propiedadNota.findUniqueOrThrow({ where: { id: notaId }, select: SELECT_NOTA });
    const editada = await this.prisma.$transaction(async (tx) => {
      await this.revisiones.registrar(tx, { tipo: TipoEntidadRevisada.PROPIEDAD_NOTA, id: notaId }, cambios, actorId);
      return tx.propiedadNota.update({ where: { id: notaId }, data: { texto: nuevo, editadaAt: new Date() }, select: SELECT_NOTA });
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad.nota_editada',
      entityType: 'Propiedad',
      entityId: propiedadId,
      after: { notaId },
      occurredAt: new Date(),
    });
    return editada;
  }

  private async existe(propiedadId: string) {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: propiedadId }, select: { id: true } });
    if (!propiedad) throw new NotFoundException(`Propiedad ${propiedadId} no existe.`);
  }
}

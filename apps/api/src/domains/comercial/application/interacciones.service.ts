import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { TipoEntidadRevisada } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import {
  camposCambiados,
  RevisionesService,
} from '@domains/plataforma/application/revisiones.service';
import type {
  ActualizarInteraccionDto,
  CrearInteraccionDto,
} from '../infrastructure/dto/interaccion.dto';

const SELECT_INTERACCION = {
  id: true,
  contactoId: true,
  tipo: true,
  fecha: true,
  resumen: true,
  createdAt: true,
  editadaAt: true,
  autor: { select: { id: true, nombreCompleto: true } },
  consulta: {
    select: {
      id: true,
      observaciones: true,
      estado: { select: { etiqueta: true } },
      operacionBuscada: { select: { etiqueta: true } },
    },
  },
  propiedad: {
    select: { id: true, direccionCalle: true, direccionAltura: true, direccionUnidad: true },
  },
  contacto: { select: { id: true, nombreCompleto: true } },
} as const;

/**
 * Caso de uso: Interacciones con un Contacto (2026-11-12, punto 1d / 4.1 del
 * plan de mejoras). Registro rápido de una llamada, un WhatsApp, una visita…
 * con un resumen, opcionalmente atado a una Consulta o a una Propiedad. Solo el
 * autor la edita y cada edición guarda la versión anterior; no se borra.
 */
@Injectable()
export class InteraccionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly revisiones: RevisionesService,
  ) {}

  listar(filtros: { contactoId?: string; consultaId?: string; propiedadId?: string }) {
    if (!filtros.contactoId && !filtros.consultaId && !filtros.propiedadId) {
      throw new BadRequestException('Indicá contactoId, consultaId o propiedadId.');
    }
    return this.prisma.interaccion.findMany({
      where: {
        contactoId: filtros.contactoId,
        consultaId: filtros.consultaId,
        propiedadId: filtros.propiedadId,
      },
      select: SELECT_INTERACCION,
      orderBy: { fecha: 'desc' },
    });
  }

  async crear(dto: CrearInteraccionDto, actorId: string) {
    await this.validarReferencias(dto.contactoId, dto.consultaId, dto.propiedadId);
    const interaccion = await this.prisma.interaccion.create({
      data: {
        contactoId: dto.contactoId,
        tipo: dto.tipo,
        fecha: dto.fecha ? new Date(dto.fecha) : new Date(),
        resumen: dto.resumen.trim(),
        consultaId: dto.consultaId,
        propiedadId: dto.propiedadId,
        autorId: actorId,
      },
      select: SELECT_INTERACCION,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'interaccion.registrada',
      entityType: 'Interaccion',
      entityId: interaccion.id,
      after: {
        contactoId: dto.contactoId,
        tipo: dto.tipo,
        consultaId: dto.consultaId,
        propiedadId: dto.propiedadId,
      },
      occurredAt: new Date(),
    });
    return interaccion;
  }

  async editar(id: string, dto: ActualizarInteraccionDto, actorId: string) {
    const actual = await this.prisma.interaccion.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException(`Interacción ${id} no existe.`);
    this.revisiones.exigirAutor(actual.autorId, actorId, 'esta interacción');

    const nuevos = {
      resumen: dto.resumen?.trim(),
      tipo: dto.tipo,
      fecha: dto.fecha ? new Date(dto.fecha).toISOString() : undefined,
    };
    if (nuevos.resumen === '') throw new BadRequestException('El resumen no puede quedar vacío.');
    const cambios = camposCambiados(
      { resumen: actual.resumen, tipo: actual.tipo, fecha: actual.fecha.toISOString() },
      nuevos,
    );
    if (cambios.length === 0)
      return this.prisma.interaccion.findUniqueOrThrow({
        where: { id },
        select: SELECT_INTERACCION,
      });

    const editada = await this.prisma.$transaction(async (tx) => {
      await this.revisiones.registrar(
        tx,
        { tipo: TipoEntidadRevisada.INTERACCION, id },
        cambios,
        actorId,
      );
      return tx.interaccion.update({
        where: { id },
        data: {
          resumen: nuevos.resumen,
          tipo: nuevos.tipo,
          fecha: nuevos.fecha ? new Date(nuevos.fecha) : undefined,
          editadaAt: new Date(),
        },
        select: SELECT_INTERACCION,
      });
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'interaccion.editada',
      entityType: 'Interaccion',
      entityId: id,
      after: { campos: cambios.map((c) => c.campo) },
      occurredAt: new Date(),
    });
    return editada;
  }

  private async validarReferencias(contactoId: string, consultaId?: string, propiedadId?: string) {
    const contacto = await this.prisma.contacto.findUnique({
      where: { id: contactoId },
      select: { id: true },
    });
    if (!contacto) throw new NotFoundException(`Contacto ${contactoId} no existe.`);
    if (consultaId) {
      const consulta = await this.prisma.consulta.findUnique({
        where: { id: consultaId },
        select: { contactoId: true },
      });
      if (!consulta || consulta.contactoId !== contactoId)
        throw new BadRequestException('La consulta elegida no es de este contacto.');
    }
    if (propiedadId) {
      const propiedad = await this.prisma.propiedad.findUnique({
        where: { id: propiedadId },
        select: { deletedAt: true },
      });
      if (!propiedad || propiedad.deletedAt)
        throw new BadRequestException('La propiedad elegida no existe.');
    }
  }
}

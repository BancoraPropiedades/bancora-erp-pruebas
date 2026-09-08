import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { Prisma } from '@prisma/client';
import type { ActualizarOfertaDto } from '../infrastructure/dto/actualizar-oferta.dto';
import type { CrearOfertaDto } from '../infrastructure/dto/crear-oferta.dto';

const INCLUDE_OFERTA = {
  propiedad: { include: { tipoPropiedad: true } },
  operacion: true,
  moneda: true,
  estadoPublicacion: true,
  caracteristicas: { include: { caracteristica: true } },
} as const;

/**
 * Caso de uso: Oferta — comercialización vigente de una Propiedad
 * (docs/01_5_DOMAIN_MODEL.md v1.4; docs/02_DATABASE_DESIGN.md §29.6,
 * Patrón B). El invariante "una Propiedad no puede tener dos Ofertas
 * vigentes de la misma operación" lo impone el índice único parcial
 * agregado a mano en la migración — acá solo se traduce esa violación a un
 * error de dominio legible en vez de dejar pasar el error crudo de Postgres.
 */
@Injectable()
export class OfertasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  async crear(dto: CrearOfertaDto, actorId: string) {
    const [operacionId, monedaId, estadoPublicacionId] = await Promise.all([
      this.catalogos.obtenerId(CATALOGO_TIPOS.OPERACION_OFERTA, dto.operacionCodigo),
      this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.monedaCodigo),
      this.catalogos.obtenerId(CATALOGO_TIPOS.ESTADO_PUBLICACION_OFERTA, dto.estadoPublicacionCodigo),
    ]);
    const caracteristicaIds = dto.caracteristicasCodigos
      ? await Promise.all(dto.caracteristicasCodigos.map((c) => this.catalogos.obtenerId(CATALOGO_TIPOS.CARACTERISTICA_PROPIEDAD, c)))
      : [];

    try {
      const oferta = await this.prisma.oferta.create({
        data: {
          propiedadId: dto.propiedadId,
          operacionId,
          precio: dto.precio,
          monedaId,
          estadoPublicacionId,
          codigoReferencia: dto.codigoReferencia,
          condicionesComerciales: dto.condicionesComerciales,
          vigenteDesde: new Date(dto.vigenteDesde),
          createdBy: actorId,
          updatedBy: actorId,
          caracteristicas: { create: caracteristicaIds.map((caracteristicaId) => ({ caracteristicaId, createdBy: actorId })) },
        },
        include: INCLUDE_OFERTA,
      });
      this.audit.record({
        actorId,
        actorType: 'user',
        action: 'oferta.creada',
        entityType: 'Oferta',
        entityId: oferta.id,
        after: { propiedadId: dto.propiedadId, operacion: dto.operacionCodigo, precio: dto.precio },
        occurredAt: new Date(),
      });
      return oferta;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(
          'Esta Propiedad ya tiene una Oferta vigente para esa operación (invariante 24, docs/01_5_DOMAIN_MODEL.md v1.4) — finalizá la vigente antes de crear otra.',
        );
      }
      throw error;
    }
  }

  listar(filtros: { propiedadId?: string; operacionCodigo?: string; soloVigentes?: boolean }) {
    return this.prisma.oferta.findMany({
      where: {
        propiedadId: filtros.propiedadId,
        operacion: filtros.operacionCodigo ? { codigo: filtros.operacionCodigo } : undefined,
        vigenteHasta: filtros.soloVigentes ? null : undefined,
      },
      include: INCLUDE_OFERTA,
      orderBy: { createdAt: 'desc' },
    });
  }

  async obtener(id: string) {
    const oferta = await this.prisma.oferta.findUnique({ where: { id }, include: INCLUDE_OFERTA });
    if (!oferta) throw new NotFoundException(`Oferta ${id} no existe.`);
    return oferta;
  }

  async actualizar(id: string, dto: ActualizarOfertaDto, actorId: string) {
    await this.obtener(id);
    const estadoPublicacionId = dto.estadoPublicacionCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.ESTADO_PUBLICACION_OFERTA, dto.estadoPublicacionCodigo)
      : undefined;
    const oferta = await this.prisma.oferta.update({
      where: { id },
      data: {
        precio: dto.precio,
        estadoPublicacionId,
        condicionesComerciales: dto.condicionesComerciales,
        updatedBy: actorId,
      },
      include: INCLUDE_OFERTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'oferta.actualizada',
      entityType: 'Oferta',
      entityId: id,
      occurredAt: new Date(),
    });
    return oferta;
  }

  /** Cierra la vigencia (Patrón B) — libera el índice único parcial para que la Propiedad pueda tener una nueva Oferta de la misma operación. */
  async finalizarVigencia(id: string, actorId: string) {
    await this.obtener(id);
    const oferta = await this.prisma.oferta.update({
      where: { id },
      data: { vigenteHasta: new Date(), updatedBy: actorId },
      include: INCLUDE_OFERTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'oferta.vigencia_finalizada',
      entityType: 'Oferta',
      entityId: id,
      occurredAt: new Date(),
    });
    return oferta;
  }
}

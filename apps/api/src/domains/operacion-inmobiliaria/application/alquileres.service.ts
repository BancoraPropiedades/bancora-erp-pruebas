import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { TipoContrato } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS, ROL_EN_CONTRATO } from '@domains/plataforma/domain/catalogo-tipos.const';
import type { ActivarAlquilerDto } from '../infrastructure/dto/activar-alquiler.dto';

const INCLUDE_ALQUILER = {
  contrato: { include: { propiedad: true, partes: { include: { contacto: true, rolEnContrato: true } } } },
  condicionesEconomicas: { include: { moneda: true, indiceActualizacion: true }, orderBy: { vigenteDesde: 'desc' as const } },
};

/**
 * Caso de uso: activación de Alquiler (docs/01_5_DOMAIN_MODEL.md §2;
 * docs/02_DATABASE_DESIGN.md §6). La activación es la creación del
 * registro — un único evento, sin estado "programado" intermedio
 * (decisión cerrada de la microfase de definición de negocio). Condiciones
 * verificadas acá, en Aplicación, nunca confiadas al cliente:
 * 1) Contrato de tipo locación; 2) al menos un Propietario en las partes;
 * 3) al menos un Inquilino; 4) `fechaInicio` ya alcanzada; 5) primera
 * condición económica provista.
 */
@Injectable()
export class AlquileresService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  async obtenerPorContrato(contratoId: string) {
    const alquiler = await this.prisma.alquiler.findUnique({ where: { contratoId }, include: INCLUDE_ALQUILER });
    if (!alquiler) throw new NotFoundException(`El Contrato ${contratoId} no tiene un Alquiler activado.`);
    return alquiler;
  }

  async activar(contratoId: string, dto: ActivarAlquilerDto, actorId: string) {
    const contrato = await this.prisma.contrato.findUnique({
      where: { id: contratoId },
      include: { partes: { include: { rolEnContrato: true } }, alquiler: true },
    });
    if (!contrato) throw new NotFoundException(`Contrato ${contratoId} no existe.`);

    // 1) tipo locación
    if (contrato.tipoContrato !== TipoContrato.LOCACION) {
      throw new BadRequestException('Solo un Contrato de tipo locación puede activar un Alquiler.');
    }
    // ya activado
    if (contrato.alquiler) {
      throw new ConflictException(`Este Contrato ya tiene un Alquiler activado (id ${contrato.alquiler.id}).`);
    }
    // 2) y 3) Propietario + Inquilino en las partes
    const roles = contrato.partes.map((p) => p.rolEnContrato.codigo);
    if (!roles.includes(ROL_EN_CONTRATO.PROPIETARIO)) {
      throw new BadRequestException('El Contrato no tiene ningún Propietario entre sus partes — no se puede activar el Alquiler.');
    }
    if (!roles.includes(ROL_EN_CONTRATO.INQUILINO)) {
      throw new BadRequestException('El Contrato no tiene ningún Inquilino entre sus partes — no se puede activar el Alquiler.');
    }
    // 4) fecha de inicio alcanzada
    if (!contrato.fechaInicio) {
      throw new BadRequestException('El Contrato no tiene `fechaInicio` cargada — no se puede activar el Alquiler.');
    }
    const hoy = new Date();
    if (contrato.fechaInicio > hoy) {
      throw new BadRequestException(
        `La fecha de inicio del Contrato (${contrato.fechaInicio.toISOString().slice(0, 10)}) todavía no llegó — el Alquiler se activa recién cuando el Contrato entra en vigencia.`,
      );
    }
    // 5) primera condición económica — ya viene validada por el DTO (monto/moneda/día obligatorios); se resuelve la moneda/índice acá.

    const monedaId = await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.monedaCodigo);
    // Aumentos programados (2026-12-02): índice con aumento + frecuencia; porcentaje fijo pide el porcentaje.
    const conAumentos = !!dto.indiceActualizacionCodigo && dto.indiceActualizacionCodigo !== 'ninguno' && !!dto.frecuenciaAjusteMeses;
    if (dto.indiceActualizacionCodigo === 'porcentaje_fijo' && conAumentos && !(dto.porcentajeAjuste && dto.porcentajeAjuste > 0)) {
      throw new BadRequestException('Indicá el porcentaje de cada aumento.');
    }
    const indiceActualizacionId = dto.indiceActualizacionCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.INDICE_ACTUALIZACION, dto.indiceActualizacionCodigo)
      : undefined;

    const alquiler = await this.prisma.$transaction(async (tx) => {
      const creado = await tx.alquiler.create({
        data: {
          contratoId,
          createdBy: actorId,
          updatedBy: actorId,
          condicionesEconomicas: {
            create: {
              monto: dto.monto,
              monedaId,
              indiceActualizacionId,
              diaVencimiento: dto.diaVencimiento,
              frecuenciaAjusteMeses: conAumentos ? dto.frecuenciaAjusteMeses : null,
              porcentajeAjuste: conAumentos && dto.indiceActualizacionCodigo === 'porcentaje_fijo' ? dto.porcentajeAjuste : null,
              vigenteDesde: contrato.fechaInicio!,
              createdBy: actorId,
            },
          },
        },
        include: INCLUDE_ALQUILER,
      });
      return creado;
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'alquiler.activado',
      entityType: 'Alquiler',
      entityId: alquiler.id,
      after: { contratoId, monto: dto.monto, moneda: dto.monedaCodigo, diaVencimiento: dto.diaVencimiento },
      occurredAt: new Date(),
    });
    return alquiler;
  }
}

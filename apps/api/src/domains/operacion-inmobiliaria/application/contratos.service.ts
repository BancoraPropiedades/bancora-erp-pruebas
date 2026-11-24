import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { TipoContrato } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS, ROL_EN_CONTRATO } from '@domains/plataforma/domain/catalogo-tipos.const';
import { calcularEstadoContrato, validarPartesMinimas } from '../domain/contrato-estado';
import { TitularidadesService } from './titularidades.service';
import type { CrearContratoDto } from '../infrastructure/dto/crear-contrato.dto';

const INCLUDE_CONTRATO = {
  propiedad: { include: { tipoPropiedad: true } },
  partes: { include: { contacto: true, rolEnContrato: true } },
  eventos: { include: { tipoEvento: true }, orderBy: { fecha: 'desc' as const } },
  depositoMoneda: true,
  alquiler: {
    include: {
      condicionesEconomicas: {
        include: { moneda: true, indiceActualizacion: true },
        orderBy: { vigenteDesde: 'desc' as const },
      },
    },
  },
};

/**
 * Caso de uso: Contrato (docs/01_5_DOMAIN_MODEL.md §1; docs/02_DATABASE_DESIGN.md
 * §6, ampliado v1.3). Deliberadamente no recibe ni persiste importe de
 * alquiler/mecanismo de actualización — eso es responsabilidad exclusiva
 * de Alquiler/AlquilerCondicionEconomica (decisión cerrada, no reabierta).
 */
@Injectable()
export class ContratosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly titularidades: TitularidadesService,
    private readonly audit: AuditService,
  ) {}

  private conEstado<
    T extends {
      fechaInicio: Date | null;
      fechaFin: Date | null;
      eventos: { tipoEvento: { codigo: string } }[];
    },
  >(contrato: T) {
    return { ...contrato, estado: calcularEstadoContrato(contrato) };
  }

  listarPorPropiedad(propiedadId: string) {
    return this.prisma.contrato
      .findMany({
        where: { propiedadId },
        include: INCLUDE_CONTRATO,
        orderBy: { fechaFirma: 'desc' },
      })
      .then((contratos) => contratos.map((c) => this.conEstado(c)));
  }

  async obtener(id: string) {
    const contrato = await this.prisma.contrato.findUnique({
      where: { id },
      include: INCLUDE_CONTRATO,
    });
    if (!contrato) throw new NotFoundException(`Contrato ${id} no existe.`);
    return this.conEstado(contrato);
  }

  async crear(dto: CrearContratoDto, actorId: string) {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: dto.propiedadId } });
    if (!propiedad || propiedad.deletedAt)
      throw new NotFoundException(`Propiedad ${dto.propiedadId} no existe.`);

    if (dto.tipoContrato === TipoContrato.LOCACION && dto.comisionPorcentaje === undefined) {
      throw new BadRequestException(
        'Un Contrato de locación requiere `comisionPorcentaje` (docs/02_DATABASE_DESIGN.md v1.3 — obligatoriedad condicionada por tipo).',
      );
    }
    if ((dto.depositoImporte === undefined) !== (dto.depositoMonedaCodigo === undefined)) {
      throw new BadRequestException(
        '`depositoImporte` y `depositoMonedaCodigo` van juntos: si se informa uno, el otro también.',
      );
    }

    // Todo Contacto referenciado debe existir — el service es la única fuente de verdad, no confiar en el cliente.
    const contactoIds = [...new Set(dto.partes.map((p) => p.contactoId))];
    const contactosExistentes = await this.prisma.contacto.count({
      where: { id: { in: contactoIds }, deletedAt: null },
    });
    if (contactosExistentes !== contactoIds.length) {
      throw new BadRequestException(
        'Alguno de los Contactos indicados como parte del Contrato no existe.',
      );
    }

    const rolesIds = await Promise.all(
      dto.partes.map(async (parte) => ({
        contactoId: parte.contactoId,
        rolCodigo: parte.rolCodigo,
        rolId: await this.catalogos.obtenerId(CATALOGO_TIPOS.ROL_EN_CONTRATO, parte.rolCodigo),
      })),
    );

    // Invariante 2 del Domain Model: locación exige Propietario + Inquilino (venta: Vendedor + Comprador).
    const validacionPartes = validarPartesMinimas(
      dto.tipoContrato,
      rolesIds.map((r) => r.rolCodigo),
    );
    if (!validacionPartes.valido) throw new BadRequestException(validacionPartes.motivo);

    // Regla cerrada de la microfase de definición de negocio: todo Contacto
    // que figure como Propietario debe tener Titularidad vigente sobre esa
    // Propiedad a la fecha de firma.
    const fechaFirma = new Date(dto.fechaFirma);
    const rolPropietarioCodigo =
      dto.tipoContrato === TipoContrato.LOCACION
        ? ROL_EN_CONTRATO.PROPIETARIO
        : ROL_EN_CONTRATO.VENDEDOR;
    const propietariosDelContrato = rolesIds
      .filter((r) => r.rolCodigo === rolPropietarioCodigo)
      .map((r) => r.contactoId);
    if (propietariosDelContrato.length > 0) {
      const conTitularidad = await this.titularidades.contactosConTitularidadVigente(
        dto.propiedadId,
        fechaFirma,
      );
      const sinTitularidad = propietariosDelContrato.filter((id) => !conTitularidad.has(id));
      if (sinTitularidad.length > 0) {
        throw new BadRequestException(
          `Los siguientes Contactos figuran como parte "${rolPropietarioCodigo}" pero no tienen Titularidad vigente sobre esta Propiedad a la fecha de firma: ${sinTitularidad.join(', ')}.`,
        );
      }
    }

    const depositoMonedaId = dto.depositoMonedaCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.depositoMonedaCodigo)
      : undefined;

    const contrato = await this.prisma.$transaction(async (tx) => {
      const creado = await tx.contrato.create({
        data: {
          tipoContrato: dto.tipoContrato,
          propiedadId: dto.propiedadId,
          fechaFirma,
          fechaInicio: dto.fechaInicio ? new Date(dto.fechaInicio) : undefined,
          fechaFin: dto.fechaFin ? new Date(dto.fechaFin) : undefined,
          depositoImporte: dto.depositoImporte,
          depositoMonedaId,
          comisionPorcentaje: dto.comisionPorcentaje,
          createdBy: actorId,
          updatedBy: actorId,
          partes: {
            create: rolesIds.map((r) => ({
              contactoId: r.contactoId,
              rolEnContratoId: r.rolId,
              createdBy: actorId,
            })),
          },
        },
        include: INCLUDE_CONTRATO,
      });
      // Cada parte adquiere la etiqueta de su rol (Inquilino, Garante,
      // Comprador…) si todavía no la tiene vigente (2026-11-24), igual que el
      // titular adquiere Propietario. Los códigos coinciden entre los dos catálogos.
      const desde = creado.fechaInicio ?? fechaFirma;
      for (const parte of creado.partes) {
        const etiqueta = await tx.catalogoValor.findFirst({
          where: {
            codigo: parte.rolEnContrato.codigo,
            catalogoTipo: { codigo: CATALOGO_TIPOS.ROL_CONTACTO },
          },
          select: { id: true },
        });
        if (!etiqueta) continue;
        const yaLaTiene = await tx.asignacionRol.findFirst({
          where: { contactoId: parte.contactoId, rolId: etiqueta.id, vigenteHasta: null },
          select: { id: true },
        });
        if (!yaLaTiene) {
          await tx.asignacionRol.create({
            data: {
              contactoId: parte.contactoId,
              rolId: etiqueta.id,
              vigenteDesde: desde,
              createdBy: actorId,
              updatedBy: actorId,
            },
          });
        }
      }
      return creado;
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'contrato.creado',
      entityType: 'Contrato',
      entityId: contrato.id,
      after: { propiedadId: dto.propiedadId, tipoContrato: dto.tipoContrato, partes: dto.partes },
      occurredAt: new Date(),
    });
    return this.conEstado(contrato);
  }
}

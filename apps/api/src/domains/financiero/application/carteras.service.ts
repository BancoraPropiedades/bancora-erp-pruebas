import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AmbitoCartera, EstadoCartera } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { combinarSaldo } from '../domain/saldo';
import type { CrearCarteraDto } from '../infrastructure/dto/crear-cartera.dto';

const INCLUDE_CARTERA = { contacto: true, tipo: true, moneda: true } as const;

/**
 * Caso de uso: Cartera (docs/01_5_DOMAIN_MODEL.md §1; docs/02_DATABASE_DESIGN.md
 * §7; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección C). Nunca
 * almacena ni devuelve un saldo guardado — siempre lo calcula desde
 * `movimientos_financieros` (invariante 17 del Domain Model).
 */
@Injectable()
export class CarterasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  /** saldo(carteraId) = SUM(importe) como destino − SUM(importe) como origen — nunca un dato almacenado. */
  async calcularSaldo(carteraId: string) {
    const [destino, origen] = await Promise.all([
      this.prisma.movimientoFinanciero.aggregate({ _sum: { importe: true }, where: { carteraDestinoId: carteraId } }),
      this.prisma.movimientoFinanciero.aggregate({ _sum: { importe: true }, where: { carteraOrigenId: carteraId } }),
    ]);
    return combinarSaldo(destino._sum.importe, origen._sum.importe);
  }

  private async conSaldo<T extends { id: string }>(cartera: T) {
    const saldo = await this.calcularSaldo(cartera.id);
    return { ...cartera, saldo };
  }

  async listar(filtros: { ambito?: AmbitoCartera; contactoId?: string; estado?: EstadoCartera } = {}) {
    const carteras = await this.prisma.cartera.findMany({
      where: { ambito: filtros.ambito, contactoId: filtros.contactoId, estado: filtros.estado },
      include: INCLUDE_CARTERA,
      orderBy: { createdAt: 'desc' },
    });
    return Promise.all(carteras.map((c) => this.conSaldo(c)));
  }

  async obtener(id: string) {
    const cartera = await this.prisma.cartera.findUnique({ where: { id }, include: INCLUDE_CARTERA });
    if (!cartera) throw new NotFoundException(`Cartera ${id} no existe.`);
    return this.conSaldo(cartera);
  }

  async crear(dto: CrearCarteraDto, actorId: string) {
    // CHECK de coherencia ambito↔contactoId (docs/02_DATABASE_DESIGN.md §7)
    // validado acá también, en Aplicación — la migración lo refuerza a
    // nivel de motor, pero fallar acá da un mensaje de negocio claro.
    if (dto.ambito === AmbitoCartera.PERSONAL && !dto.contactoId) {
      throw new BadRequestException('Una Cartera de ámbito PERSONAL exige `contactoId`.');
    }
    if (dto.ambito === AmbitoCartera.EMPRESARIAL && dto.contactoId) {
      throw new BadRequestException('Una Cartera de ámbito EMPRESARIAL no puede tener `contactoId` — no pertenece a ningún Contacto.');
    }
    if (dto.contactoId) {
      const contacto = await this.prisma.contacto.findUnique({ where: { id: dto.contactoId } });
      if (!contacto || contacto.deletedAt) throw new NotFoundException(`Contacto ${dto.contactoId} no existe.`);
    }

    const tipoId = await this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_CARTERA, dto.tipoCodigo);
    const monedaId = await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.monedaCodigo);

    const cartera = await this.prisma.cartera.create({
      data: {
        ambito: dto.ambito,
        contactoId: dto.contactoId,
        tipoId,
        monedaId,
        nombre: dto.nombre,
        createdBy: actorId,
        updatedBy: actorId,
      },
      include: INCLUDE_CARTERA,
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'cartera.creada',
      entityType: 'Cartera',
      entityId: cartera.id,
      after: { ambito: dto.ambito, contactoId: dto.contactoId, tipoCodigo: dto.tipoCodigo, monedaCodigo: dto.monedaCodigo, nombre: dto.nombre },
      occurredAt: new Date(),
    });

    return this.conSaldo(cartera);
  }

  async desactivar(id: string, actorId: string) {
    const cartera = await this.prisma.cartera.findUnique({ where: { id } });
    if (!cartera) throw new NotFoundException(`Cartera ${id} no existe.`);
    if (cartera.estado === EstadoCartera.INACTIVA) throw new ConflictException('Esta Cartera ya está inactiva.');

    const actualizada = await this.prisma.cartera.update({
      where: { id },
      data: { estado: EstadoCartera.INACTIVA, updatedBy: actorId },
      include: INCLUDE_CARTERA,
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'cartera.desactivada',
      entityType: 'Cartera',
      entityId: id,
      after: { estado: EstadoCartera.INACTIVA },
      occurredAt: new Date(),
    });

    return this.conSaldo(actualizada);
  }
}

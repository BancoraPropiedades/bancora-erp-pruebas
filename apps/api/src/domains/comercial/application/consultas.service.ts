import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import type { Prisma } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS, ESTADO_CONSULTA } from '@domains/plataforma/domain/catalogo-tipos.const';
import {
  confirmarCampo,
  marcarComoHumano,
  type CampoConProveniencia,
  type ProvenienciaCampos,
} from '../domain/consulta-proveniencia';
import type { ActualizarConsultaDto } from '../infrastructure/dto/actualizar-consulta.dto';
import type { CrearConsultaDto } from '../infrastructure/dto/crear-consulta.dto';

const INCLUDE_CONSULTA = {
  contacto: true,
  lead: { include: { estado: true } },
  oferta: true,
  canalOrigen: true,
  operacionBuscada: true,
  presupuestoMoneda: true,
  estado: true,
  caracteristicas: { include: { caracteristica: true } },
} as const;

/** DTO campo (camelCase, sufijo "Codigo" o valor plano) → clave de `proveniencia_campos` (docs/02_DATABASE_DESIGN.md §29.10). */
const CAMPO_A_PROVENIENCIA: Record<string, CampoConProveniencia> = {
  operacionBuscadaCodigo: 'operacionBuscadaId',
  presupuestoMonto: 'presupuestoMonto',
  presupuestoMonedaCodigo: 'presupuestoMonedaId',
  ubicacionBuscada: 'ubicacionBuscada',
  ambientes: 'ambientes',
  dormitorios: 'dormitorios',
  banos: 'banos',
  superficieM2: 'superficieM2',
  cochera: 'cochera',
};

/**
 * Caso de uso: Consulta (docs/01_5_DOMAIN_MODEL.md v1.4; docs/02_DATABASE_DESIGN.md
 * §29.2). El historial de cambios de una Consulta vive en `Auditoria`
 * (reutilización aprobada en la Etapa 2, no una tabla de versionado nueva) —
 * crear una fila nueva de Consulta es una decisión de negocio (¿es una
 * necesidad distinta o la misma que evoluciona?), no algo que este service
 * decida solo.
 */
@Injectable()
export class ConsultasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  async crear(dto: CrearConsultaDto, actorId: string) {
    const [canalOrigenId, operacionBuscadaId, presupuestoMonedaId, estadoId] = await Promise.all([
      dto.canalOrigenCodigo ? this.catalogos.obtenerId(CATALOGO_TIPOS.CANAL_COMUNICACION, dto.canalOrigenCodigo) : Promise.resolve(undefined),
      dto.operacionBuscadaCodigo
        ? this.catalogos.obtenerId(CATALOGO_TIPOS.OPERACION_BUSCADA, dto.operacionBuscadaCodigo)
        : Promise.resolve(undefined),
      dto.presupuestoMonedaCodigo ? this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.presupuestoMonedaCodigo) : Promise.resolve(undefined),
      this.catalogos.obtenerId(CATALOGO_TIPOS.ESTADO_CONSULTA, ESTADO_CONSULTA.NUEVA),
    ]);
    const caracteristicaIds = dto.caracteristicasCodigos
      ? await Promise.all(dto.caracteristicasCodigos.map((c) => this.catalogos.obtenerId(CATALOGO_TIPOS.CARACTERISTICA_PROPIEDAD, c)))
      : [];

    const provenienciaCampos = this.provenienciaDesdeDto(dto, actorId);

    const consulta = await this.prisma.consulta.create({
      data: {
        contactoId: dto.contactoId,
        leadId: dto.leadId,
        fecha: new Date(dto.fecha),
        canalOrigenId,
        operacionBuscadaId,
        presupuestoMonto: dto.presupuestoMonto,
        presupuestoMonedaId,
        ubicacionBuscada: dto.ubicacionBuscada,
        ambientes: dto.ambientes,
        dormitorios: dto.dormitorios,
        banos: dto.banos,
        superficieM2: dto.superficieM2,
        cochera: dto.cochera,
        observaciones: dto.observaciones,
        estadoId,
        provenienciaCampos: provenienciaCampos as unknown as Prisma.InputJsonValue,
        createdBy: actorId,
        updatedBy: actorId,
        caracteristicas: { create: caracteristicaIds.map((caracteristicaId) => ({ caracteristicaId, createdBy: actorId })) },
      },
      include: INCLUDE_CONSULTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.creada',
      entityType: 'Consulta',
      entityId: consulta.id,
      after: { contactoId: dto.contactoId, leadId: dto.leadId ?? null },
      occurredAt: new Date(),
    });
    return consulta;
  }

  listar(filtros: { contactoId?: string; leadId?: string; estadoCodigo?: string; ofertaId?: string }) {
    return this.prisma.consulta.findMany({
      where: {
        contactoId: filtros.contactoId,
        leadId: filtros.leadId,
        ofertaId: filtros.ofertaId,
        estado: filtros.estadoCodigo ? { codigo: filtros.estadoCodigo } : undefined,
      },
      include: INCLUDE_CONSULTA,
      orderBy: { fecha: 'desc' },
    });
  }

  async obtener(id: string) {
    const consulta = await this.prisma.consulta.findUnique({ where: { id }, include: INCLUDE_CONSULTA });
    if (!consulta) throw new NotFoundException(`Consulta ${id} no existe.`);
    return consulta;
  }

  async actualizar(id: string, dto: ActualizarConsultaDto, actorId: string) {
    const actual = await this.obtener(id);
    const [operacionBuscadaId, presupuestoMonedaId, estadoId] = await Promise.all([
      dto.operacionBuscadaCodigo
        ? this.catalogos.obtenerId(CATALOGO_TIPOS.OPERACION_BUSCADA, dto.operacionBuscadaCodigo)
        : Promise.resolve(undefined),
      dto.presupuestoMonedaCodigo ? this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.presupuestoMonedaCodigo) : Promise.resolve(undefined),
      dto.estadoCodigo ? this.catalogos.obtenerId(CATALOGO_TIPOS.ESTADO_CONSULTA, dto.estadoCodigo) : Promise.resolve(undefined),
    ]);
    const provenienciaCampos: ProvenienciaCampos = {
      ...((actual.provenienciaCampos as ProvenienciaCampos | null) ?? {}),
      ...this.provenienciaDesdeDto(dto, actorId),
    };

    const consulta = await this.prisma.consulta.update({
      where: { id },
      data: {
        operacionBuscadaId,
        presupuestoMonto: dto.presupuestoMonto,
        presupuestoMonedaId,
        ubicacionBuscada: dto.ubicacionBuscada,
        ambientes: dto.ambientes,
        dormitorios: dto.dormitorios,
        banos: dto.banos,
        superficieM2: dto.superficieM2,
        cochera: dto.cochera,
        observaciones: dto.observaciones,
        estadoId,
        proximaAccion: dto.proximaAccion,
        proximaAccionFecha: dto.proximaAccionFecha ? new Date(dto.proximaAccionFecha) : undefined,
        provenienciaCampos: provenienciaCampos as unknown as Prisma.InputJsonValue,
        updatedBy: actorId,
      },
      include: INCLUDE_CONSULTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.actualizada',
      entityType: 'Consulta',
      entityId: id,
      occurredAt: new Date(),
    });
    return consulta;
  }

  async confirmarCampo(id: string, campo: CampoConProveniencia, actorId: string) {
    const actual = await this.obtener(id);
    const provenienciaCampos = confirmarCampo(actual.provenienciaCampos as ProvenienciaCampos | null, campo, actorId);
    const consulta = await this.prisma.consulta.update({
      where: { id },
      data: { provenienciaCampos: provenienciaCampos as unknown as Prisma.InputJsonValue, updatedBy: actorId },
      include: INCLUDE_CONSULTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.campo_confirmado',
      entityType: 'Consulta',
      entityId: id,
      after: { campo },
      occurredAt: new Date(),
    });
    return consulta;
  }

  async vincularLead(id: string, leadId: string, actorId: string) {
    await this.obtener(id);
    if (!(await this.prisma.lead.findUnique({ where: { id: leadId } }))) {
      throw new NotFoundException(`Lead ${leadId} no existe.`);
    }
    const consulta = await this.prisma.consulta.update({
      where: { id },
      data: { leadId, updatedBy: actorId },
      include: INCLUDE_CONSULTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.vinculada_lead',
      entityType: 'Consulta',
      entityId: id,
      after: { leadId },
      occurredAt: new Date(),
    });
    return consulta;
  }

  /** Interés explícito en una Oferta — referencia de lectura/asociación (docs/01_SYSTEM_ARCHITECTURE.md §7.5), no un match calculado ni una reserva. */
  async vincularOferta(id: string, ofertaId: string, actorId: string) {
    await this.obtener(id);
    if (!(await this.prisma.oferta.findUnique({ where: { id: ofertaId } }))) {
      throw new NotFoundException(`Oferta ${ofertaId} no existe.`);
    }
    const consulta = await this.prisma.consulta.update({
      where: { id },
      data: { ofertaId, updatedBy: actorId },
      include: INCLUDE_CONSULTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.vinculada_oferta',
      entityType: 'Consulta',
      entityId: id,
      after: { ofertaId },
      occurredAt: new Date(),
    });
    return consulta;
  }

  private provenienciaDesdeDto(dto: object, actorId: string): ProvenienciaCampos {
    const valores = dto as Record<string, unknown>;
    const camposProvistos = Object.entries(CAMPO_A_PROVENIENCIA)
      .filter(([clave]) => valores[clave] !== undefined)
      .map(([, campo]) => campo);
    return marcarComoHumano(camposProvistos, actorId);
  }
}

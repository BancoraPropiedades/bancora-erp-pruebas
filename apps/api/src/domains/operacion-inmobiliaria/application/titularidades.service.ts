import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { AsignacionesRolService } from '@domains/comercial/application/asignaciones-rol.service';
import { CATALOGO_TIPOS, ROL_CONTACTO } from '@domains/plataforma/domain/catalogo-tipos.const';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import type { CrearTitularidadDto } from '../infrastructure/dto/crear-titularidad.dto';

const INCLUDE_TITULARIDAD = { contacto: { include: { tipoDocumento: true } } } as const;

/**
 * Caso de uso: Titularidad (docs/01_5_DOMAIN_MODEL.md §2; docs/02_DATABASE_DESIGN.md
 * §6, §16). Entidad explícita — no un atributo de Contacto ni sustituto de
 * AsignacionRol (decisión ya aprobada, no reabierta acá).
 */
@Injectable()
export class TitularidadesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly asignacionesRol: AsignacionesRolService,
    private readonly audit: AuditService,
  ) {}

  listarPorPropiedad(propiedadId: string, filtros: { soloVigentes?: boolean } = {}) {
    return this.prisma.titularidad.findMany({
      where: { propiedadId, vigenteHasta: filtros.soloVigentes ? null : undefined },
      include: INCLUDE_TITULARIDAD,
      orderBy: { vigenteDesde: 'desc' },
    });
  }

  /** Suma de porcentajes vigentes de una Propiedad en una fecha dada — invariante 14 del Domain Model. */
  private async sumaVigente(propiedadId: string, enFecha: Date, excluirId?: string): Promise<number> {
    const vigentes = await this.prisma.titularidad.findMany({
      where: {
        propiedadId,
        id: excluirId ? { not: excluirId } : undefined,
        vigenteDesde: { lte: enFecha },
        OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: enFecha } }],
      },
      select: { porcentaje: true },
    });
    return vigentes.reduce((acumulado, fila) => acumulado + Number(fila.porcentaje), 0);
  }

  async crear(dto: CrearTitularidadDto, actorId: string) {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: dto.propiedadId } });
    if (!propiedad || propiedad.deletedAt) throw new NotFoundException(`Propiedad ${dto.propiedadId} no existe.`);
    const contacto = await this.prisma.contacto.findUnique({ where: { id: dto.contactoId } });
    if (!contacto || contacto.deletedAt) throw new NotFoundException(`Contacto ${dto.contactoId} no existe.`);

    const vigenteDesde = dto.vigenteDesde ? new Date(dto.vigenteDesde) : new Date();

    // Invariante 14: la suma de porcentajes vigentes y simultáneos de una Propiedad nunca supera el 100%.
    const sumaActual = await this.sumaVigente(dto.propiedadId, vigenteDesde);
    if (sumaActual + dto.porcentaje > 100) {
      throw new BadRequestException(
        `La Titularidad vigente de esta Propiedad ya suma ${sumaActual}% — agregar ${dto.porcentaje}% superaría el 100% permitido (invariante 14 del modelo de dominio).`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // "Toda Titularidad presupone que el Contacto tiene, o adquiere junto
      // con la Titularidad, el rol de Contacto Propietario" (docs/01_5_DOMAIN_MODEL.md
      // §3) — se adquiere acá si todavía no lo tenía, en la misma transacción.
      const yaEsPropietario = await this.asignacionesRol.obtenerVigente(dto.contactoId, ROL_CONTACTO.PROPIETARIO, vigenteDesde);
      if (!yaEsPropietario) {
        const rolPropietarioId = await this.catalogos.obtenerId(CATALOGO_TIPOS.ROL_CONTACTO, ROL_CONTACTO.PROPIETARIO);
        await tx.asignacionRol.create({
          data: { contactoId: dto.contactoId, rolId: rolPropietarioId, vigenteDesde, createdBy: actorId, updatedBy: actorId },
        });
        this.audit.record({
          actorId,
          actorType: 'user',
          action: 'asignacion_rol.creada',
          entityType: 'AsignacionRol',
          entityId: dto.contactoId,
          after: { contactoId: dto.contactoId, rol: ROL_CONTACTO.PROPIETARIO, origen: 'titularidad' },
          occurredAt: new Date(),
        });
      }

      const titularidad = await tx.titularidad.create({
        data: {
          propiedadId: dto.propiedadId,
          contactoId: dto.contactoId,
          porcentaje: dto.porcentaje,
          vigenteDesde,
          createdBy: actorId,
          updatedBy: actorId,
        },
        include: INCLUDE_TITULARIDAD,
      });
      this.audit.record({
        actorId,
        actorType: 'user',
        action: 'titularidad.creada',
        entityType: 'Titularidad',
        entityId: titularidad.id,
        after: { propiedadId: dto.propiedadId, contactoId: dto.contactoId, porcentaje: dto.porcentaje },
        occurredAt: new Date(),
      });
      return titularidad;
    });
  }

  async cerrar(id: string, actorId: string) {
    const titularidad = await this.prisma.titularidad.findUnique({ where: { id } });
    if (!titularidad) throw new NotFoundException(`Titularidad ${id} no existe.`);
    if (titularidad.vigenteHasta) throw new BadRequestException('Esta Titularidad ya está cerrada.');

    const actualizada = await this.prisma.titularidad.update({
      where: { id },
      data: { vigenteHasta: new Date(), updatedBy: actorId },
      include: INCLUDE_TITULARIDAD,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'titularidad.cerrada',
      entityType: 'Titularidad',
      entityId: id,
      after: { vigenteHasta: actualizada.vigenteHasta },
      occurredAt: new Date(),
    });
    return actualizada;
  }

  /** Contactos con Titularidad vigente sobre una Propiedad en una fecha dada — usado por ContratosService para validar que todo Propietario de un Contrato tenga Titularidad vigente (regla cerrada de la microfase de definición de negocio). */
  async contactosConTitularidadVigente(propiedadId: string, enFecha: Date): Promise<Set<string>> {
    const filas = await this.prisma.titularidad.findMany({
      where: {
        propiedadId,
        vigenteDesde: { lte: enFecha },
        OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: enFecha } }],
      },
      select: { contactoId: true },
    });
    return new Set(filas.map((f) => f.contactoId));
  }
}

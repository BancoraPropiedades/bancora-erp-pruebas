import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import type { CrearContactoDto } from '../infrastructure/dto/crear-contacto.dto';
import type { ActualizarContactoDto } from '../infrastructure/dto/actualizar-contacto.dto';

const INCLUDE_ROLES_VIGENTES = {
  where: { vigenteHasta: null },
  include: { rol: true },
} as const;

/**
 * Caso de uso: identidad de Contacto (docs/02_DATABASE_DESIGN.md §5). A
 * partir del vertical slice (docs/02_DATABASE_DESIGN.md v1.3 §31) deja de
 * ser de solo lectura: alta y edición básica mínimas para poder ejecutar
 * el flujo Contacto → Asignación de Rol → Titularidad → Contrato →
 * Alquiler desde la aplicación. No es todavía el Hub completo de
 * Contactos del prototipo (deliberado — ver informe del slice).
 */
@Injectable()
export class ContactosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  /** Búsqueda simple por nombre, documento o teléfono — nunca resuelve identidad por teléfono, solo filtra (docs/02_DATABASE_DESIGN.md §29.7). */
  listar(q?: string) {
    return this.prisma.contacto.findMany({
      where: q
        ? {
            deletedAt: null,
            OR: [
              { nombreCompleto: { contains: q, mode: 'insensitive' } },
              { numeroDocumento: { contains: q } },
              { telefono: { contains: q } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : { deletedAt: null },
      include: { tipoDocumento: true, asignacionesRol: INCLUDE_ROLES_VIGENTES },
      orderBy: { nombreCompleto: 'asc' },
      take: 50,
    });
  }

  async obtener(id: string) {
    const contacto = await this.prisma.contacto.findUnique({
      where: { id },
      include: {
        tipoDocumento: true,
        asignacionesRol: { include: { rol: true }, orderBy: { vigenteDesde: 'desc' } },
        _count: { select: { leads: true, consultas: true, conversaciones: true } },
      },
    });
    if (!contacto || contacto.deletedAt) throw new NotFoundException(`Contacto ${id} no existe.`);
    return contacto;
  }

  /** Invariante 1 del Domain Model: no pueden coexistir dos Contactos que representen la misma identidad — reforzado acá porque el `@@unique` de Prisma solo lanza un error genérico de Postgres, no uno legible por el usuario. */
  private async validarUnicidad(tipoDocumentoId: string, numeroDocumento: string, excluirId?: string) {
    const existente = await this.prisma.contacto.findFirst({
      where: { tipoDocumentoId, numeroDocumento, deletedAt: null, id: excluirId ? { not: excluirId } : undefined },
    });
    if (existente) {
      throw new ConflictException(`Ya existe un Contacto con ese tipo y número de documento (id ${existente.id}).`);
    }
  }

  async crear(dto: CrearContactoDto, actorId: string) {
    const tipoDocumentoId = await this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_DOCUMENTO, dto.tipoDocumentoCodigo);
    await this.validarUnicidad(tipoDocumentoId, dto.numeroDocumento);
    const contacto = await this.prisma.contacto.create({
      data: {
        tipoPersona: dto.tipoPersona,
        tipoDocumentoId,
        numeroDocumento: dto.numeroDocumento,
        nombreCompleto: dto.nombreCompleto,
        email: dto.email,
        telefono: dto.telefono,
        direccionCalle: dto.direccionCalle,
        direccionAltura: dto.direccionAltura,
        direccionBarrio: dto.direccionBarrio,
        direccionZona: dto.direccionZona,
        notas: dto.notas,
      },
      include: { tipoDocumento: true },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'contacto.creado',
      entityType: 'Contacto',
      entityId: contacto.id,
      after: { nombreCompleto: contacto.nombreCompleto, tipoDocumento: dto.tipoDocumentoCodigo, numeroDocumento: dto.numeroDocumento },
      occurredAt: new Date(),
    });
    return contacto;
  }

  async actualizar(id: string, dto: ActualizarContactoDto, actorId: string) {
    const actual = await this.obtener(id);
    const contacto = await this.prisma.contacto.update({
      where: { id },
      data: {
        nombreCompleto: dto.nombreCompleto,
        email: dto.email,
        telefono: dto.telefono,
        direccionCalle: dto.direccionCalle,
        direccionAltura: dto.direccionAltura,
        direccionBarrio: dto.direccionBarrio,
        direccionZona: dto.direccionZona,
        notas: dto.notas,
      },
      include: { tipoDocumento: true },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'contacto.actualizado',
      entityType: 'Contacto',
      entityId: id,
      before: { nombreCompleto: actual.nombreCompleto, email: actual.email, telefono: actual.telefono },
      after: { nombreCompleto: contacto.nombreCompleto, email: contacto.email, telefono: contacto.telefono },
      occurredAt: new Date(),
    });
    return contacto;
  }
}

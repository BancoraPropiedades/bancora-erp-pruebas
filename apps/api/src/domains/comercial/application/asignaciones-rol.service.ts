import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import type { CrearAsignacionRolDto } from '../infrastructure/dto/crear-asignacion-rol.dto';
import { codigoDeEtiqueta } from '../domain/etiquetas';

/**
 * Caso de uso: ciclo de vida de Asignación de Rol (docs/01_5_DOMAIN_MODEL.md
 * §2, §6; docs/02_DATABASE_DESIGN.md §5 "asignaciones_rol"). Distinta del
 * Rol de acceso de Usuario — no se mezclan responsabilidades.
 */
@Injectable()
export class AsignacionesRolService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  listar(filtros: { contactoId?: string; soloVigentes?: boolean }) {
    return this.prisma.asignacionRol.findMany({
      where: {
        contactoId: filtros.contactoId,
        vigenteHasta: filtros.soloVigentes ? null : undefined,
      },
      include: { rol: true, contacto: true },
      orderBy: { vigenteDesde: 'desc' },
    });
  }

  /** Resuelve el id de una Asignación de Rol vigente de un Contacto para un código de rol dado, o `null` si no existe — usado por TitularidadesService/ContratosService para validar reglas de negocio sin duplicar la consulta. */
  async obtenerVigente(contactoId: string, rolCodigo: string, enFecha?: Date) {
    const rol = await this.prisma.catalogoValor.findFirst({
      where: { codigo: rolCodigo, catalogoTipo: { codigo: CATALOGO_TIPOS.ROL_CONTACTO } },
    });
    if (!rol) return null;
    return this.prisma.asignacionRol.findFirst({
      where: {
        contactoId,
        rolId: rol.id,
        vigenteDesde: enFecha ? { lte: enFecha } : undefined,
        OR: enFecha
          ? [{ vigenteHasta: null }, { vigenteHasta: { gte: enFecha } }]
          : [{ vigenteHasta: null }],
      },
    });
  }

  async crear(dto: CrearAsignacionRolDto, actorId: string) {
    const contacto = await this.prisma.contacto.findUnique({ where: { id: dto.contactoId } });
    if (!contacto || contacto.deletedAt)
      throw new NotFoundException(`Contacto ${dto.contactoId} no existe.`);

    const rolId = await this.catalogos.obtenerId(CATALOGO_TIPOS.ROL_CONTACTO, dto.rolCodigo);
    const vigenteDesde = dto.vigenteDesde ? new Date(dto.vigenteDesde) : new Date();

    const vigente = await this.obtenerVigente(dto.contactoId, dto.rolCodigo);
    if (vigente) {
      throw new BadRequestException(
        `El Contacto ya tiene una Asignación de Rol "${dto.rolCodigo}" vigente (id ${vigente.id}) — cerrala antes de crear una nueva, en vez de duplicarla.`,
      );
    }

    const asignacion = await this.prisma.asignacionRol.create({
      data: {
        contactoId: dto.contactoId,
        rolId,
        vigenteDesde,
        createdBy: actorId,
        updatedBy: actorId,
      },
      include: { rol: true, contacto: true },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'asignacion_rol.creada',
      entityType: 'AsignacionRol',
      entityId: asignacion.id,
      after: { contactoId: dto.contactoId, rol: dto.rolCodigo, vigenteDesde },
      occurredAt: new Date(),
    });
    return asignacion;
  }

  /**
   * Etiquetas del contacto (2026-11-24, pedido del usuario: unificar roles y
   * etiquetas). Una etiqueta es un valor del catálogo `rol_contacto`; tenerla
   * es tener la Asignación de Rol vigente. Cualquiera puede crear una nueva;
   * si ya existe (aunque esté escrita distinto), se usa esa.
   */
  async crearEtiqueta(nombre: string, actorId: string) {
    const etiqueta = nombre.trim().replace(/\s+/g, ' ');
    const codigo = codigoDeEtiqueta(etiqueta);
    if (!codigo) throw new BadRequestException('Escribí un nombre para la etiqueta.');
    const tipo = await this.prisma.catalogoTipo.findUnique({
      where: { codigo: CATALOGO_TIPOS.ROL_CONTACTO },
    });
    if (!tipo) throw new NotFoundException('No existe el catálogo de etiquetas.');
    const existente = await this.prisma.catalogoValor.findUnique({
      where: { catalogoTipoId_codigo: { catalogoTipoId: tipo.id, codigo } },
    });
    if (existente) {
      return existente.activo
        ? existente
        : this.prisma.catalogoValor.update({ where: { id: existente.id }, data: { activo: true } });
    }
    const orden = await this.prisma.catalogoValor.count({ where: { catalogoTipoId: tipo.id } });
    const creada = await this.prisma.catalogoValor.create({
      data: { catalogoTipoId: tipo.id, codigo, etiqueta, orden },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'etiqueta_contacto.creada',
      entityType: 'CatalogoValor',
      entityId: creada.id,
      after: { codigo, etiqueta },
      occurredAt: new Date(),
    });
    return creada;
  }

  /**
   * Deja al contacto con exactamente esas etiquetas: abre las que faltan y
   * cierra (no borra) las que ya no van — el historial queda.
   */
  async sincronizar(contactoId: string, codigos: string[], actorId: string) {
    const contacto = await this.prisma.contacto.findUnique({
      where: { id: contactoId },
      select: { deletedAt: true },
    });
    if (!contacto || contacto.deletedAt)
      throw new NotFoundException(`Contacto ${contactoId} no existe.`);
    const pedidas = [...new Set(codigos)];
    const valores = await this.prisma.catalogoValor.findMany({
      where: { codigo: { in: pedidas }, catalogoTipo: { codigo: CATALOGO_TIPOS.ROL_CONTACTO } },
    });
    const desconocidas = pedidas.filter((c) => !valores.some((v) => v.codigo === c));
    if (desconocidas.length)
      throw new BadRequestException(`Etiquetas desconocidas: ${desconocidas.join(', ')}.`);

    const vigentes = await this.prisma.asignacionRol.findMany({
      where: { contactoId, vigenteHasta: null },
      include: { rol: true },
    });
    const hoy = new Date();
    const abrir = valores.filter((v) => !vigentes.some((a) => a.rolId === v.id));
    const cerrar = vigentes.filter((a) => !pedidas.includes(a.rol.codigo));
    await this.prisma.$transaction([
      ...abrir.map((v) =>
        this.prisma.asignacionRol.create({
          data: {
            contactoId,
            rolId: v.id,
            vigenteDesde: hoy,
            createdBy: actorId,
            updatedBy: actorId,
          },
        }),
      ),
      ...cerrar.map((a) =>
        this.prisma.asignacionRol.update({
          where: { id: a.id },
          data: { vigenteHasta: hoy, updatedBy: actorId },
        }),
      ),
    ]);
    if (abrir.length || cerrar.length) {
      this.audit.record({
        actorId,
        actorType: 'user',
        action: 'contacto.etiquetas_cambiadas',
        entityType: 'Contacto',
        entityId: contactoId,
        before: { etiquetas: vigentes.map((a) => a.rol.codigo) },
        after: { etiquetas: pedidas },
        occurredAt: new Date(),
      });
    }
    return this.listar({ contactoId, soloVigentes: true });
  }

  async cerrar(id: string, actorId: string) {
    const asignacion = await this.prisma.asignacionRol.findUnique({ where: { id } });
    if (!asignacion) throw new NotFoundException(`Asignación de Rol ${id} no existe.`);
    if (asignacion.vigenteHasta)
      throw new BadRequestException('Esta Asignación de Rol ya está cerrada.');

    const actualizada = await this.prisma.asignacionRol.update({
      where: { id },
      data: { vigenteHasta: new Date(), updatedBy: actorId },
      include: { rol: true, contacto: true },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'asignacion_rol.cerrada',
      entityType: 'AsignacionRol',
      entityId: id,
      after: { vigenteHasta: actualizada.vigenteHasta },
      occurredAt: new Date(),
    });
    return actualizada;
  }
}

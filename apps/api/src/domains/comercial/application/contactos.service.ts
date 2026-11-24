import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { GeminiService } from '@infrastructure/gemini/gemini.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { Prisma } from '@prisma/client';
import type { CrearContactoDto } from '../infrastructure/dto/crear-contacto.dto';
import {
  POR_PAGINA_DEFECTO,
  type ListarContactosQuery,
} from '../infrastructure/dto/listar-contactos.query';
import type { ActualizarContactoDto } from '../infrastructure/dto/actualizar-contacto.dto';
import { errorFechaNacimiento } from '../domain/cumpleanos';
import { AsignacionesRolService } from './asignaciones-rol.service';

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
    private readonly gemini: GeminiService,
    private readonly asignaciones: AsignacionesRolService,
  ) {}

  /**
   * Búsqueda por nombre, documento, teléfono o email, con filtro opcional
   * por rol vigente y paginación (2026-10-01) — nunca resuelve identidad
   * por teléfono, solo filtra (docs/02_DATABASE_DESIGN.md §29.7).
   */
  listar(filtros: ListarContactosQuery = {}) {
    const porPagina = filtros.porPagina ?? POR_PAGINA_DEFECTO;
    return this.prisma.contacto.findMany({
      where: this.filtro(filtros),
      include: { tipoDocumento: true, asignacionesRol: INCLUDE_ROLES_VIGENTES },
      orderBy:
        filtros.orden === 'recientes'
          ? [{ createdAt: 'desc' }, { id: 'asc' }]
          : [{ nombreCompleto: 'asc' }, { id: 'asc' }],
      skip: ((filtros.pagina ?? 1) - 1) * porPagina,
      take: porPagina,
    });
  }

  /** Total de Contactos que cumplen los mismos filtros que `listar` (para "X de N" en la paginación). */
  async contar(filtros: ListarContactosQuery = {}) {
    return { total: await this.prisma.contacto.count({ where: this.filtro(filtros) }) };
  }

  private filtro({ q, rol }: ListarContactosQuery): Prisma.ContactoWhereInput {
    const texto = q?.trim();
    return {
      deletedAt: null,
      ...(texto
        ? {
            OR: [
              { nombreCompleto: { contains: texto, mode: 'insensitive' } },
              { numeroDocumento: { contains: texto } },
              { telefono: { contains: texto } },
              { email: { contains: texto, mode: 'insensitive' } },
            ],
          }
        : {}),
      // Una o varias etiquetas (separadas por coma): con cualquiera de ellas.
      ...(rol
        ? {
            asignacionesRol: {
              some: {
                vigenteHasta: null,
                rol: {
                  codigo: {
                    in: rol
                      .split(',')
                      .map((r) => r.trim())
                      .filter(Boolean),
                  },
                },
              },
            },
          }
        : {}),
    };
  }

  async obtener(id: string) {
    const contacto = await this.prisma.contacto.findUnique({
      where: { id },
      include: {
        tipoDocumento: true,
        asignacionesRol: { include: { rol: true }, orderBy: { vigenteDesde: 'desc' } },
        _count: { select: { consultas: true, conversaciones: true } },
      },
    });
    if (!contacto || contacto.deletedAt) throw new NotFoundException(`Contacto ${id} no existe.`);
    return contacto;
  }

  /** Invariante 1 del Domain Model: no pueden coexistir dos Contactos que representen la misma identidad — reforzado acá porque el `@@unique` de Prisma solo lanza un error genérico de Postgres, no uno legible por el usuario. */
  private async validarUnicidad(
    tipoDocumentoId: string,
    numeroDocumento: string,
    excluirId?: string,
  ) {
    const existente = await this.prisma.contacto.findFirst({
      where: {
        tipoDocumentoId,
        numeroDocumento,
        deletedAt: null,
        id: excluirId ? { not: excluirId } : undefined,
      },
    });
    if (existente) {
      throw new ConflictException(
        `Ya existe un Contacto con ese tipo y número de documento (id ${existente.id}).`,
      );
    }
  }

  async crear(dto: CrearContactoDto, actorId: string) {
    const tipoDocumentoId = await this.catalogos.obtenerId(
      CATALOGO_TIPOS.TIPO_DOCUMENTO,
      dto.tipoDocumentoCodigo,
    );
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
        ...this.nacimiento(dto),
      },
      include: { tipoDocumento: true },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'contacto.creado',
      entityType: 'Contacto',
      entityId: contacto.id,
      after: {
        nombreCompleto: contacto.nombreCompleto,
        tipoDocumento: dto.tipoDocumentoCodigo,
        numeroDocumento: dto.numeroDocumento,
      },
      occurredAt: new Date(),
    });
    if (dto.etiquetas?.length)
      await this.asignaciones.sincronizar(contacto.id, dto.etiquetas, actorId);
    return contacto;
  }

  /**
   * Día, mes y año de nacimiento: se mandan juntos (si viene alguno, los que
   * faltan quedan vacíos). Sin ninguno, no se tocan.
   */
  private nacimiento(dto: {
    nacimientoDia?: number | null;
    nacimientoMes?: number | null;
    nacimientoAnio?: number | null;
  }) {
    if (
      dto.nacimientoDia === undefined &&
      dto.nacimientoMes === undefined &&
      dto.nacimientoAnio === undefined
    )
      return {};
    const f = {
      dia: dto.nacimientoDia ?? null,
      mes: dto.nacimientoMes ?? null,
      anio: dto.nacimientoAnio ?? null,
    };
    const error = errorFechaNacimiento(f, new Date().getUTCFullYear());
    if (error) throw new BadRequestException(error);
    return { nacimientoDia: f.dia, nacimientoMes: f.mes, nacimientoAnio: f.anio };
  }

  async actualizar(id: string, dto: ActualizarContactoDto, actorId: string) {
    const actual = await this.obtener(id);
    const contacto = await this.prisma.contacto.update({
      where: { id },
      data: {
        ...this.nacimiento(dto),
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
      before: {
        nombreCompleto: actual.nombreCompleto,
        email: actual.email,
        telefono: actual.telefono,
      },
      after: {
        nombreCompleto: contacto.nombreCompleto,
        email: contacto.email,
        telefono: contacto.telefono,
      },
      occurredAt: new Date(),
    });
    return contacto;
  }

  /**
   * Resumen generado con Gemini a partir de historial estructurado —
   * deliberadamente sin conversaciones/mensajes (no se manda contenido de
   * chats de clientes a una API externa, ver README de Comercial). A
   * demanda (botón en la ficha), nunca automático.
   */
  async generarResumenIa(id: string, actorId: string) {
    const contacto = await this.prisma.contacto.findUnique({
      where: { id },
      include: {
        asignacionesRol: { include: { rol: true }, orderBy: { vigenteDesde: 'desc' } },
        consultas: {
          include: {
            operacionBuscada: true,
            presupuestoMoneda: true,
            estado: true,
            origen: true,
            prioridad: true,
          },
          orderBy: { fecha: 'desc' },
        },
        titularidades: { include: { propiedad: true } },
        contratoPartes: { include: { contrato: true, rolEnContrato: true } },
      },
    });
    if (!contacto || contacto.deletedAt) throw new NotFoundException(`Contacto ${id} no existe.`);

    const historial = {
      nombre: contacto.nombreCompleto,
      tipoPersona: contacto.tipoPersona,
      roles: contacto.asignacionesRol.map((r) => ({
        rol: r.rol.etiqueta,
        vigente: !r.vigenteHasta,
        desde: r.vigenteDesde,
        hasta: r.vigenteHasta,
      })),
      consultas: contacto.consultas.map((c) => ({
        fecha: c.fecha,
        operacionBuscada: c.operacionBuscada?.etiqueta ?? null,
        ubicacionBuscada: c.ubicacionBuscada,
        presupuestoMonto: c.presupuestoMonto,
        presupuestoMoneda: c.presupuestoMoneda?.etiqueta ?? null,
        ambientes: c.ambientes,
        dormitorios: c.dormitorios,
        banos: c.banos,
        superficieM2: c.superficieM2,
        cochera: c.cochera,
        observaciones: c.observaciones,
        estado: c.estado.etiqueta,
        origen: c.origen?.etiqueta ?? null,
        prioridad: c.prioridad?.etiqueta ?? null,
        cerrada: c.cerradoAt,
      })),
      titularidades: contacto.titularidades.map((t) => ({
        propiedad: [t.propiedad.direccionCalle, t.propiedad.direccionAltura]
          .filter(Boolean)
          .join(' '),
        porcentaje: t.porcentaje,
        vigente: !t.vigenteHasta,
      })),
      contratos: contacto.contratoPartes.map((p) => ({
        tipoContrato: p.contrato.tipoContrato,
        rolEnContrato: p.rolEnContrato.etiqueta,
        fechaFirma: p.contrato.fechaFirma,
      })),
    };

    const prompt = [
      'Sos un asistente para un agente inmobiliario en Bariloche, Argentina.',
      'A partir del siguiente JSON con el historial estructurado de un Contacto,',
      'escribí un resumen breve (4 a 6 líneas, texto plano sin markdown) en español',
      'que le sirva al agente para recordar rápidamente quién es esta persona:',
      'qué rol tiene, qué buscó u ofreció, en qué operaciones participó, y cualquier',
      'patrón relevante (ej. inquilino recurrente, comprador con presupuesto alto).',
      'No inventes datos que no estén en el JSON.',
      '',
      JSON.stringify(historial),
    ].join('\n');

    const resumenIa = await this.gemini.generarTexto(prompt);

    const actualizado = await this.prisma.contacto.update({
      where: { id },
      data: { resumenIa, resumenIaGeneradoEn: new Date() },
      include: { tipoDocumento: true },
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'contacto.resumen_generado',
      entityType: 'Contacto',
      entityId: id,
      after: { resumenIa },
      occurredAt: new Date(),
    });

    return actualizado;
  }
}

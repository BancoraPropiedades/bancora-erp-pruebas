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
import {
  identidadPrincipal,
  normalizarCuit,
  normalizarDni,
  soloDigitos,
  type Identidad,
} from '../domain/documentos';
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
              // DNI y CUIT se guardan solo con dígitos: se buscan sin puntos ni guiones.
              ...(texto.replace(/\D/g, '').length >= 4
                ? [
                    { dni: { contains: texto.replace(/\D/g, '') } },
                    { cuit: { contains: texto.replace(/\D/g, '') } },
                  ]
                : []),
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

  /** DNI y CUIT normalizados (solo dígitos) o 400 si están mal escritos; vacío = sin dato. */
  private documentos(dni: string | null | undefined, cuit: string | null | undefined) {
    const d = dni?.trim() ? normalizarDni(dni) : null;
    if (dni?.trim() && !d) throw new BadRequestException('El DNI tiene que tener 7 u 8 números.');
    const c = cuit?.trim() ? normalizarCuit(cuit) : null;
    if (cuit?.trim() && !c)
      throw new BadRequestException(
        'El CUIT no es válido: revisá los 11 números (el último es el dígito verificador).',
      );
    return { dni: d, cuit: c };
  }

  /** Que el DNI o el CUIT no sean ya de otro contacto (con su nombre en el error). */
  private async validarDocumentosLibres(
    docs: { dni: string | null; cuit: string | null },
    excluirId?: string,
  ) {
    for (const [campo, valor] of Object.entries(docs) as ['dni' | 'cuit', string | null][]) {
      if (!valor) continue;
      const otro = await this.prisma.contacto.findFirst({
        where: { [campo]: valor, deletedAt: null, id: excluirId ? { not: excluirId } : undefined },
        select: { id: true, nombreCompleto: true },
      });
      if (otro)
        throw new ConflictException(
          `Ese ${campo === 'dni' ? 'DNI' : 'CUIT'} ya es de ${otro.nombreCompleto} (id ${otro.id}).`,
        );
    }
  }

  async crear(dto: CrearContactoDto, actorId: string) {
    const docs = this.documentos(dto.dni, dto.cuit);
    // Quien todavía manda el documento como tipo + número: si es un DNI o CUIT
    // bien escrito, va también a su campo; si no, queda solo como principal (como antes).
    if (!docs.dni && dto.tipoDocumentoCodigo === 'DNI' && dto.numeroDocumento)
      docs.dni = normalizarDni(dto.numeroDocumento);
    if (!docs.cuit && dto.tipoDocumentoCodigo === 'CUIT' && dto.numeroDocumento)
      docs.cuit = normalizarCuit(dto.numeroDocumento);
    let identidad: Identidad | null = identidadPrincipal({
      ...docs,
      esEmpresa: dto.tipoPersona === 'JURIDICA',
    });
    if (!identidad && dto.tipoDocumentoCodigo && dto.numeroDocumento?.trim()) {
      identidad = {
        tipoDocumentoCodigo: dto.tipoDocumentoCodigo,
        numeroDocumento: dto.numeroDocumento.trim(),
      };
    }
    if (!identidad && dto.telefono && soloDigitos(dto.telefono).length >= 6) {
      identidad = { tipoDocumentoCodigo: 'SIN_DOC', numeroDocumento: soloDigitos(dto.telefono) };
    }
    if (!identidad)
      throw new BadRequestException(
        'Cargá el DNI, el CUIT, otro documento o al menos un teléfono.',
      );
    await this.validarDocumentosLibres(docs);
    const tipoDocumentoId = await this.catalogos.obtenerId(
      CATALOGO_TIPOS.TIPO_DOCUMENTO,
      identidad.tipoDocumentoCodigo,
    );
    await this.validarUnicidad(tipoDocumentoId, identidad.numeroDocumento);
    const contacto = await this.prisma.contacto.create({
      data: {
        tipoPersona: dto.tipoPersona,
        tipoDocumentoId,
        numeroDocumento: identidad.numeroDocumento,
        dni: docs.dni,
        cuit: docs.cuit,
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
        tipoDocumento: identidad.tipoDocumentoCodigo,
        numeroDocumento: identidad.numeroDocumento,
        dni: docs.dni,
        cuit: docs.cuit,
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

  /**
   * DNI/CUIT al editar: lo que no se manda no cambia. Si cambian, se
   * recalcula la identificación principal; si se borran los dos y la
   * principal era uno de ellos, pasa a "sin documentar" con el teléfono.
   */
  private async cambiosDeDocumentos(
    actual: Awaited<ReturnType<ContactosService['obtener']>>,
    dto: ActualizarContactoDto,
  ) {
    if (dto.dni === undefined && dto.cuit === undefined) return {};
    const docs = this.documentos(
      dto.dni === undefined ? actual.dni : dto.dni,
      dto.cuit === undefined ? actual.cuit : dto.cuit,
    );
    await this.validarDocumentosLibres(docs, actual.id);
    let identidad = identidadPrincipal({ ...docs, esEmpresa: actual.tipoPersona === 'JURIDICA' });
    if (!identidad) {
      const eraDniOCuit = ['DNI', 'CUIT'].includes(actual.tipoDocumento?.codigo ?? '');
      if (!eraDniOCuit) return { dni: null, cuit: null };
      const telefono = dto.telefono ?? actual.telefono;
      if (!telefono || soloDigitos(telefono).length < 6) {
        throw new BadRequestException(
          'Sin DNI ni CUIT hace falta al menos un teléfono para identificarlo.',
        );
      }
      identidad = { tipoDocumentoCodigo: 'SIN_DOC', numeroDocumento: soloDigitos(telefono) };
    }
    const tipoDocumentoId = await this.catalogos.obtenerId(
      CATALOGO_TIPOS.TIPO_DOCUMENTO,
      identidad.tipoDocumentoCodigo,
    );
    await this.validarUnicidad(tipoDocumentoId, identidad.numeroDocumento, actual.id);
    return { ...docs, tipoDocumentoId, numeroDocumento: identidad.numeroDocumento };
  }

  async actualizar(id: string, dto: ActualizarContactoDto, actorId: string) {
    const actual = await this.obtener(id);
    const documentos = await this.cambiosDeDocumentos(actual, dto);
    const contacto = await this.prisma.contacto.update({
      where: { id },
      data: {
        ...documentos,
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
        dni: actual.dni,
        cuit: actual.cuit,
      },
      after: {
        nombreCompleto: contacto.nombreCompleto,
        email: contacto.email,
        telefono: contacto.telefono,
        dni: contacto.dni,
        cuit: contacto.cuit,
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

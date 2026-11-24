import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { type Prisma, TipoEntidadRevisada, TipoPersona } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { GeminiService } from '@infrastructure/gemini/gemini.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import {
  camposCambiados,
  RevisionesService,
} from '@domains/plataforma/application/revisiones.service';
import { CATALOGO_TIPOS, ESTADO_CONSULTA } from '@domains/plataforma/domain/catalogo-tipos.const';
import {
  confirmarCampo,
  marcarComoHumano,
  type CampoConProveniencia,
  type ProvenienciaCampos,
} from '../domain/consulta-proveniencia';
import {
  esEstadoCerrado,
  ESTADOS_ABIERTOS,
  MotivoPerdidaRequeridoError,
  TransicionConsultaInvalidaError,
  validarMotivoPerdida,
  validarTransicionConsulta,
} from '../domain/consulta-transiciones';
import { claveTelefono, soloDigitos } from '../domain/importacion-contactos';
import type { ActualizarConsultaDto } from '../infrastructure/dto/actualizar-consulta.dto';
import type { CambiarEstadoConsultaDto } from '../infrastructure/dto/cambiar-estado-consulta.dto';
import type { CrearConsultaDto } from '../infrastructure/dto/crear-consulta.dto';
import type { RegistroRapidoDto } from '../infrastructure/dto/registro-rapido.dto';

const INCLUDE_CONSULTA = {
  contacto: true,
  oferta: {
    include: {
      operacion: true,
      moneda: true,
      propiedad: {
        select: {
          id: true,
          direccionCalle: true,
          direccionAltura: true,
          direccionUnidad: true,
          direccionBarrio: true,
        },
      },
    },
  },
  canalOrigen: true,
  operacionBuscada: true,
  presupuestoMoneda: true,
  estado: true,
  origen: true,
  prioridad: true,
  motivoPerdida: true,
  caracteristicas: { include: { caracteristica: true } },
  _count: { select: { interacciones: true } },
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

/** "Hoy" en Argentina, como fecha (`@db.Date`). */
const hoyArgentina = () =>
  new Date(`${new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`);

const limpiar = (texto: string | null | undefined) => {
  const t = texto?.trim();
  return t ? t : null;
};

export interface FiltrosConsultas {
  contactoId?: string;
  estadoCodigo?: string;
  ofertaId?: string;
  agenteAsignadoId?: string;
  sinAgente?: boolean;
  /** Solo las que siguen vivas (ni concretadas ni perdidas). */
  abiertas?: boolean;
  /** Tipos de operación (compra, alquiler_permanente…), uno o varios. */
  operaciones?: string[];
}

/**
 * Caso de uso: Consulta (docs/01_5_DOMAIN_MODEL.md v1.4; docs/02_DATABASE_DESIGN.md
 * §29.2). Desde 2026-11-18 (pedido del usuario: "son muy confusas las
 * diferencias") es la única entidad del seguimiento comercial: qué busca el
 * contacto y en qué etapa está, quién la sigue, con qué prioridad y de
 * dónde vino. Reemplaza al Lead (`LeadsService` ya no existe). Toda
 * mutación queda en `Auditoria`; las observaciones editadas, en el
 * historial de textos.
 */
@Injectable()
export class ConsultasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
    private readonly gemini: GeminiService,
    private readonly revisiones: RevisionesService,
  ) {}

  async crear(dto: CrearConsultaDto, actorId: string, tx: Prisma.TransactionClient = this.prisma) {
    const agenteAsignadoId = dto.agenteAsignadoId ?? actorId;
    await this.exigirAgenteActivo(agenteAsignadoId);
    if (dto.ofertaId) await this.exigirOferta(dto.ofertaId);
    const opcional = (tipo: string, codigo?: string) =>
      codigo ? this.catalogos.obtenerId(tipo, codigo) : Promise.resolve(undefined);
    const [
      canalOrigenId,
      operacionBuscadaId,
      presupuestoMonedaId,
      estadoId,
      origenId,
      prioridadId,
    ] = await Promise.all([
      opcional(CATALOGO_TIPOS.CANAL_COMUNICACION, dto.canalOrigenCodigo),
      opcional(CATALOGO_TIPOS.OPERACION_BUSCADA, dto.operacionBuscadaCodigo),
      opcional(CATALOGO_TIPOS.MONEDA, dto.presupuestoMonedaCodigo),
      this.catalogos.obtenerId(CATALOGO_TIPOS.ESTADO_CONSULTA, ESTADO_CONSULTA.NUEVA),
      opcional(CATALOGO_TIPOS.ORIGEN_LEAD, dto.origenCodigo),
      opcional(CATALOGO_TIPOS.PRIORIDAD_LEAD, dto.prioridadCodigo),
    ]);
    const caracteristicaIds = dto.caracteristicasCodigos
      ? await Promise.all(
          dto.caracteristicasCodigos.map((c) =>
            this.catalogos.obtenerId(CATALOGO_TIPOS.CARACTERISTICA_PROPIEDAD, c),
          ),
        )
      : [];

    const provenienciaCampos = this.provenienciaDesdeDto(dto, actorId);

    const consulta = await tx.consulta.create({
      data: {
        contactoId: dto.contactoId,
        fecha: dto.fecha ? new Date(dto.fecha) : hoyArgentina(),
        canalOrigenId,
        operacionBuscadaId,
        presupuestoMonto: dto.presupuestoMonto,
        presupuestoMonedaId,
        ubicacionBuscada: limpiar(dto.ubicacionBuscada),
        ambientes: dto.ambientes,
        dormitorios: dto.dormitorios,
        banos: dto.banos,
        superficieM2: dto.superficieM2,
        cochera: dto.cochera,
        observaciones: limpiar(dto.observaciones),
        estadoId,
        origenId,
        prioridadId,
        agenteAsignadoId,
        ofertaId: dto.ofertaId,
        proximaAccion: limpiar(dto.proximaAccion),
        proximaAccionFecha: dto.proximaAccionFecha ? new Date(dto.proximaAccionFecha) : undefined,
        provenienciaCampos: provenienciaCampos as unknown as Prisma.InputJsonValue,
        createdBy: actorId,
        updatedBy: actorId,
        caracteristicas: {
          create: caracteristicaIds.map((caracteristicaId) => ({
            caracteristicaId,
            createdBy: actorId,
          })),
        },
      },
      include: INCLUDE_CONSULTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.creada',
      entityType: 'Consulta',
      entityId: consulta.id,
      after: {
        contactoId: dto.contactoId,
        agenteAsignadoId,
        origen: dto.origenCodigo ?? null,
        ofertaId: dto.ofertaId ?? null,
      },
      occurredAt: new Date(),
    });
    return consulta;
  }

  /**
   * Registro en caliente (2026-11-18): persona + consulta en un paso. Si el
   * teléfono ya es de un contacto, se usa ese (no se duplica); si no, se da
   * de alta "Sin documentar" con el teléfono como identificación.
   */
  async registroRapido(dto: RegistroRapidoDto, actorId: string) {
    let contactoId = dto.contactoId;
    let contactoNuevo = false;
    if (contactoId) {
      const existe = await this.prisma.contacto.findFirst({
        where: { id: contactoId, deletedAt: null },
        select: { id: true },
      });
      if (!existe) throw new NotFoundException('Ese contacto no existe.');
    } else if (dto.contacto) {
      const existente = await this.contactoPorTelefono(dto.contacto.telefono);
      if (existente) contactoId = existente.id;
      else {
        const digitos = soloDigitos(dto.contacto.telefono);
        if (digitos.length < 6)
          throw new BadRequestException('El teléfono tiene que tener al menos 6 números.');
        const sinDocumentoId = await this.catalogos.obtenerId(
          CATALOGO_TIPOS.TIPO_DOCUMENTO,
          'SIN_DOC',
        );
        const creado = await this.prisma.contacto.create({
          data: {
            tipoPersona: TipoPersona.FISICA,
            tipoDocumentoId: sinDocumentoId,
            numeroDocumento: digitos,
            nombreCompleto: dto.contacto.nombreCompleto.trim(),
            telefono: dto.contacto.telefono.trim(),
            email: dto.contacto.email?.trim() || undefined,
          },
          select: { id: true },
        });
        contactoId = creado.id;
        contactoNuevo = true;
        this.audit.record({
          actorId,
          actorType: 'user',
          action: 'contacto.creado',
          entityType: 'Contacto',
          entityId: creado.id,
          after: {
            nombreCompleto: dto.contacto.nombreCompleto,
            tipoDocumento: 'SIN_DOC',
            origen: 'registro_rapido',
          },
          occurredAt: new Date(),
        });
      }
    } else {
      throw new BadRequestException('Indicá el contacto: uno existente o nombre y teléfono.');
    }

    const consulta = await this.crear(
      {
        contactoId: contactoId,
        operacionBuscadaCodigo: dto.operacionBuscadaCodigo,
        ofertaId: dto.ofertaId,
        presupuestoMonto: dto.presupuestoMonto,
        presupuestoMonedaCodigo:
          dto.presupuestoMonto !== undefined ? (dto.presupuestoMonedaCodigo ?? 'USD') : undefined,
        ubicacionBuscada: dto.ubicacionBuscada,
        origenCodigo: dto.origenCodigo,
        agenteAsignadoId: dto.agenteAsignadoId,
        observaciones: dto.observaciones,
      },
      actorId,
    );
    return { consulta, contactoId: contactoId, contactoNuevo };
  }

  /** El contacto vigente con ese teléfono (comparando como la importación: últimos 10 dígitos, sin el "15"). */
  private async contactoPorTelefono(telefono: string) {
    const clave = claveTelefono(telefono);
    if (clave.length < 6) return null;
    const candidatos = await this.prisma.contacto.findMany({
      where: {
        deletedAt: null,
        OR: [
          { telefono: { contains: clave.slice(-6) } },
          { numeroDocumento: { contains: clave.slice(-6) } },
        ],
      },
      select: {
        id: true,
        telefono: true,
        numeroDocumento: true,
        tipoDocumento: { select: { codigo: true } },
      },
      take: 50,
    });
    return (
      candidatos.find(
        (c) =>
          (c.telefono && claveTelefono(c.telefono) === clave) ||
          (c.tipoDocumento.codigo === 'SIN_DOC' && claveTelefono(c.numeroDocumento) === clave),
      ) ?? null
    );
  }

  listar(filtros: FiltrosConsultas) {
    return this.prisma.consulta.findMany({
      where: {
        contactoId: filtros.contactoId,
        ofertaId: filtros.ofertaId,
        agenteAsignadoId: filtros.sinAgente ? null : filtros.agenteAsignadoId,
        operacionBuscada: filtros.operaciones?.length
          ? { codigo: { in: filtros.operaciones } }
          : undefined,
        estado: filtros.estadoCodigo
          ? { codigo: filtros.estadoCodigo }
          : filtros.abiertas
            ? { codigo: { in: ESTADOS_ABIERTOS } }
            : undefined,
      },
      include: INCLUDE_CONSULTA,
      orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
    });
  }

  /** Cuántas consultas abiertas hay de cada tipo de operación (accesos del buscador y filtros del panel). */
  async abiertasPorOperacion() {
    const [tipos, grupos] = await Promise.all([
      this.catalogos.listarPorTipo(CATALOGO_TIPOS.OPERACION_BUSCADA),
      this.prisma.consulta.groupBy({
        by: ['operacionBuscadaId'],
        where: { estado: { codigo: { in: ESTADOS_ABIERTOS } } },
        _count: { _all: true },
      }),
    ]);
    const porId = new Map(grupos.map((g) => [g.operacionBuscadaId, g._count._all]));
    return tipos.map((t) => ({
      codigo: t.codigo,
      etiqueta: t.etiqueta,
      abiertas: porId.get(t.id) ?? 0,
    }));
  }

  async obtener(id: string) {
    const consulta = await this.prisma.consulta.findUnique({
      where: { id },
      include: INCLUDE_CONSULTA,
    });
    if (!consulta) throw new NotFoundException(`Consulta ${id} no existe.`);
    return consulta;
  }

  async actualizar(id: string, dto: ActualizarConsultaDto, actorId: string) {
    const actual = await this.obtener(id);
    const opcional = (tipo: string, codigo?: string) =>
      codigo ? this.catalogos.obtenerId(tipo, codigo) : Promise.resolve(undefined);
    const [operacionBuscadaId, presupuestoMonedaId, prioridadId, origenId] = await Promise.all([
      opcional(CATALOGO_TIPOS.OPERACION_BUSCADA, dto.operacionBuscadaCodigo),
      opcional(CATALOGO_TIPOS.MONEDA, dto.presupuestoMonedaCodigo),
      opcional(CATALOGO_TIPOS.PRIORIDAD_LEAD, dto.prioridadCodigo),
      opcional(CATALOGO_TIPOS.ORIGEN_LEAD, dto.origenCodigo),
    ]);
    const provenienciaCampos: ProvenienciaCampos = {
      ...((actual.provenienciaCampos as ProvenienciaCampos | null) ?? {}),
      ...this.provenienciaDesdeDto(dto, actorId),
    };
    const observaciones = dto.observaciones === undefined ? undefined : limpiar(dto.observaciones);
    const cambios = camposCambiados({ observaciones: actual.observaciones }, { observaciones });

    const consulta = await this.prisma.$transaction(async (tx) => {
      // Las observaciones anteriores quedan en el historial (como la descripción del Lead).
      if (actual.observaciones !== null) {
        await this.revisiones.registrar(
          tx,
          { tipo: TipoEntidadRevisada.CONSULTA, id },
          cambios,
          actorId,
        );
      }
      return tx.consulta.update({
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
          observaciones,
          prioridadId,
          origenId,
          proximaAccion: dto.proximaAccion,
          proximaAccionFecha: dto.proximaAccionFecha ? new Date(dto.proximaAccionFecha) : undefined,
          provenienciaCampos: provenienciaCampos as unknown as Prisma.InputJsonValue,
          updatedBy: actorId,
        },
        include: INCLUDE_CONSULTA,
      });
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.actualizada',
      entityType: 'Consulta',
      entityId: id,
      // El texto de las observaciones no va a la auditoría: solo que cambiaron.
      after: {
        prioridad: dto.prioridadCodigo,
        origen: dto.origenCodigo,
        observacionesModificadas: cambios.length > 0 || undefined,
      },
      occurredAt: new Date(),
    });
    return consulta;
  }

  async cambiarEstado(id: string, dto: CambiarEstadoConsultaDto, actorId: string) {
    const actual = await this.obtener(id);
    const desde = actual.estado.codigo;
    const hacia = dto.estadoCodigo;
    const motivoPerdidaId = dto.motivoPerdidaCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MOTIVO_PERDIDA_LEAD, dto.motivoPerdidaCodigo)
      : null;
    try {
      validarTransicionConsulta(desde, hacia);
      validarMotivoPerdida(hacia, motivoPerdidaId);
    } catch (error) {
      if (
        error instanceof TransicionConsultaInvalidaError ||
        error instanceof MotivoPerdidaRequeridoError
      ) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
    const estadoId = await this.catalogos.obtenerId(CATALOGO_TIPOS.ESTADO_CONSULTA, hacia);
    const consulta = await this.prisma.consulta.update({
      where: { id },
      data: {
        estadoId,
        motivoPerdidaId,
        cerradoAt: esEstadoCerrado(hacia) ? new Date() : null,
        updatedBy: actorId,
      },
      include: INCLUDE_CONSULTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.estado_cambiado',
      entityType: 'Consulta',
      entityId: id,
      before: { estado: desde },
      after: { estado: hacia, motivoPerdida: dto.motivoPerdidaCodigo ?? null },
      occurredAt: new Date(),
    });
    return consulta;
  }

  async asignarAgente(id: string, agenteAsignadoId: string, actorId: string) {
    await this.obtener(id);
    await this.exigirAgenteActivo(agenteAsignadoId);
    const consulta = await this.prisma.consulta.update({
      where: { id },
      data: { agenteAsignadoId, updatedBy: actorId },
      include: INCLUDE_CONSULTA,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'consulta.agente_asignado',
      entityType: 'Consulta',
      entityId: id,
      after: { agenteAsignadoId },
      occurredAt: new Date(),
    });
    return consulta;
  }

  async confirmarCampo(id: string, campo: CampoConProveniencia, actorId: string) {
    const actual = await this.obtener(id);
    const provenienciaCampos = confirmarCampo(
      actual.provenienciaCampos as ProvenienciaCampos | null,
      campo,
      actorId,
    );
    const consulta = await this.prisma.consulta.update({
      where: { id },
      data: {
        provenienciaCampos: provenienciaCampos as unknown as Prisma.InputJsonValue,
        updatedBy: actorId,
      },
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

  /** Interés explícito en una Oferta — referencia de lectura/asociación (docs/01_SYSTEM_ARCHITECTURE.md §7.5), no un match calculado ni una reserva. */
  async vincularOferta(id: string, ofertaId: string, actorId: string) {
    await this.obtener(id);
    await this.exigirOferta(ofertaId);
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

  private async exigirOferta(ofertaId: string) {
    if (!(await this.prisma.oferta.findUnique({ where: { id: ofertaId }, select: { id: true } }))) {
      throw new NotFoundException(`Oferta ${ofertaId} no existe.`);
    }
  }

  /** El agente tiene que ser un usuario activo (no hay FK: ver la nota de `agenteAsignadoId` en el schema). */
  private async exigirAgenteActivo(usuarioId: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { deletedAt: true },
    });
    if (!usuario || usuario.deletedAt)
      throw new BadRequestException('El agente elegido no es un usuario activo.');
  }

  /**
   * Sugiere los campos estructurados de una Consulta a partir de texto
   * libre — nunca persiste nada, solo devuelve la sugerencia para que el
   * agente la revise (y eventualmente confirme al crear la Consulta por
   * la vía normal, que la marca HUMAN_CONFIRMED). Los códigos de catálogo
   * que Gemini devuelva se validan contra los valores reales — uno
   * inventado se descarta en vez de propagarse.
   */
  async extraerDesdeTexto(detalle: string) {
    const [canales, operaciones, monedas, caracteristicas] = await Promise.all([
      this.catalogos.listarPorTipo(CATALOGO_TIPOS.CANAL_COMUNICACION),
      this.catalogos.listarPorTipo(CATALOGO_TIPOS.OPERACION_BUSCADA),
      this.catalogos.listarPorTipo(CATALOGO_TIPOS.MONEDA),
      this.catalogos.listarPorTipo(CATALOGO_TIPOS.CARACTERISTICA_PROPIEDAD),
    ]);

    const listarOpciones = (valores: { codigo: string; etiqueta: string }[]) =>
      valores.map((v) => `${v.codigo} (${v.etiqueta})`).join(', ');

    const prompt = [
      'Sos un asistente que ayuda a un agente inmobiliario en Bariloche, Argentina',
      'a cargar una Consulta de un cliente a partir de una descripción libre.',
      'Extraé SOLO los datos que estén explícita o razonablemente implícitos en',
      'el texto. Si un dato no aparece, usá null — nunca inventes.',
      '',
      `Canales de comunicación válidos: ${listarOpciones(canales)}`,
      `Operaciones buscadas válidas: ${listarOpciones(operaciones)}`,
      `Monedas válidas: ${listarOpciones(monedas)}`,
      `Características de propiedad válidas: ${listarOpciones(caracteristicas)}`,
      '',
      'Para los campos de catálogo (canalOrigenCodigo, operacionBuscadaCodigo,',
      'presupuestoMonedaCodigo, caracteristicasCodigos) usá EXACTAMENTE el código',
      '(la parte antes del paréntesis) de una de las opciones listadas arriba,',
      'nunca un valor inventado.',
      '',
      'Devolvé un objeto JSON con esta forma exacta:',
      '{"canalOrigenCodigo": string|null, "operacionBuscadaCodigo": string|null,',
      '"ubicacionBuscada": string|null, "presupuestoMonto": number|null,',
      '"presupuestoMonedaCodigo": string|null, "ambientes": number|null,',
      '"dormitorios": number|null, "banos": number|null, "superficieM2": number|null,',
      '"cochera": boolean|null, "caracteristicasCodigos": string[]}',
      '',
      `Texto del cliente: "${detalle}"`,
    ].join('\n');

    const sugerido = await this.gemini.generarJSON<Record<string, unknown>>(prompt);

    const codigosDe = (valores: { codigo: string }[]) => new Set(valores.map((v) => v.codigo));
    const canalesValidos = codigosDe(canales);
    const operacionesValidas = codigosDe(operaciones);
    const monedasValidas = codigosDe(monedas);
    const caracteristicasValidas = codigosDe(caracteristicas);

    const comoTexto = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
    const comoNumero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    const comoCodigo = (v: unknown, validos: Set<string>) =>
      typeof v === 'string' && validos.has(v) ? v : null;

    return {
      canalOrigenCodigo: comoCodigo(sugerido.canalOrigenCodigo, canalesValidos),
      operacionBuscadaCodigo: comoCodigo(sugerido.operacionBuscadaCodigo, operacionesValidas),
      ubicacionBuscada: comoTexto(sugerido.ubicacionBuscada),
      presupuestoMonto: comoNumero(sugerido.presupuestoMonto),
      presupuestoMonedaCodigo: comoCodigo(sugerido.presupuestoMonedaCodigo, monedasValidas),
      ambientes: comoNumero(sugerido.ambientes),
      dormitorios: comoNumero(sugerido.dormitorios),
      banos: comoNumero(sugerido.banos),
      superficieM2: comoNumero(sugerido.superficieM2),
      cochera: typeof sugerido.cochera === 'boolean' ? sugerido.cochera : null,
      caracteristicasCodigos: Array.isArray(sugerido.caracteristicasCodigos)
        ? sugerido.caracteristicasCodigos.filter(
            (c): c is string => typeof c === 'string' && caracteristicasValidas.has(c),
          )
        : [],
    };
  }

  private provenienciaDesdeDto(dto: object, actorId: string): ProvenienciaCampos {
    const valores = dto as Record<string, unknown>;
    const camposProvistos = Object.entries(CAMPO_A_PROVENIENCIA)
      .filter(([clave]) => valores[clave] !== undefined)
      .map(([, campo]) => campo);
    return marcarComoHumano(camposProvistos, actorId);
  }
}

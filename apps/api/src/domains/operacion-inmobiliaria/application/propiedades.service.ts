import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { type EstadoPropiedad, Prisma } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { esCaracteristicaComercial } from '../domain/caracteristicas';
import type { ActualizarPropiedadDto } from '../infrastructure/dto/actualizar-propiedad.dto';
import type { CrearPropiedadDto } from '../infrastructure/dto/crear-propiedad.dto';
import type { ListarPropiedadesQuery } from '../infrastructure/dto/listar-propiedades.query';

/** Solo el id de la primera foto (la portada): la galería completa se pide aparte. */
const INCLUDE_PORTADA = { orderBy: { orden: 'asc' as const }, take: 1, select: { id: true } };

const INCLUDE_DETALLE = {
  tipoPropiedad: true,
  expensasMoneda: true,
  imagenes: INCLUDE_PORTADA,
  _count: { select: { imagenes: true } },
  ofertas: { include: { operacion: true, moneda: true, estadoPublicacion: true, caracteristicas: { include: { caracteristica: true } } } },
  caracteristicas: { include: { caracteristica: true }, orderBy: { caracteristica: { orden: 'asc' } } },
} as const;

/** Campos de texto/número que se copian tal cual del DTO (los de catálogo se resuelven aparte). */
const CAMPOS_DIRECTOS = [
  'direccionCalle',
  'direccionAltura',
  'direccionUnidad',
  'direccionBarrio',
  'direccionZona',
  'm2Cubiertos',
  'm2Totales',
  'dormitorios',
  'banos',
  'ambientes',
  'cocheras',
  'descripcion',
  'expensasMonto',
  'servicios',
  'ubicacionLlaves',
  'instruccionesAcceso',
  'notasInternas',
] as const;

/** Columnas NOT NULL: en una edición pueden omitirse, nunca vaciarse. */
const OBLIGATORIOS = ['tipoPropiedadCodigo', 'direccionCalle', 'direccionAltura'] as const;

/**
 * Caso de uso: Propiedad (docs/02_DATABASE_DESIGN.md §6) — identidad física
 * del inmueble más sus datos operativos (2026-09-30: unidad, expensas,
 * servicios, llaves, acceso, notas internas). El valor y las condiciones
 * comerciales viven en la Oferta, no acá.
 */
@Injectable()
export class PropiedadesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  listar({ q, estado, tipo, operacion, barrio, precioMin, precioMax, moneda, archivadas }: ListarPropiedadesQuery = {}) {
    const filtraPrecio = precioMin !== undefined || precioMax !== undefined;
    if (filtraPrecio && !moneda) {
      throw new BadRequestException('Para filtrar por precio indicá la moneda (USD o ARS).');
    }
    if (precioMin !== undefined && precioMax !== undefined && precioMin > precioMax) {
      throw new BadRequestException('El precio mínimo no puede ser mayor que el máximo.');
    }
    // Operación y precio se evalúan sobre la MISMA Oferta vigente (no "alguna en venta" y "alguna barata").
    const oferta =
      operacion || filtraPrecio
        ? {
            some: {
              vigenteHasta: null,
              ...(operacion ? { operacion: { codigo: operacion } } : {}),
              ...(moneda && filtraPrecio ? { moneda: { codigo: moneda } } : {}),
              ...(filtraPrecio ? { precio: { gte: precioMin, lte: precioMax } } : {}),
            },
          }
        : undefined;
    return this.prisma.propiedad.findMany({
      where: {
        deletedAt: null,
        archivadaAt: archivadas === 'true' ? { not: null } : null,
        ...(estado ? { estado } : {}),
        ...(tipo ? { tipoPropiedad: { codigo: tipo } } : {}),
        ...(barrio ? { direccionBarrio: { equals: barrio, mode: 'insensitive' as const } } : {}),
        ...(oferta ? { ofertas: oferta } : {}),
        ...(q
          ? {
              OR: [
                { direccionCalle: { contains: q, mode: 'insensitive' as const } },
                { direccionBarrio: { contains: q, mode: 'insensitive' as const } },
                { direccionZona: { contains: q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      include: {
        tipoPropiedad: true,
        imagenes: INCLUDE_PORTADA,
        _count: { select: { ofertas: true, imagenes: true } },
        // Ofertas vigentes con su precio, para la columna del listado.
        ofertas: {
          where: { vigenteHasta: null },
          select: { id: true, precio: true, operacion: { select: { codigo: true, etiqueta: true } }, moneda: { select: { codigo: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Barrios cargados (sin repetir) con cuántas Propiedades tiene cada uno — opciones del filtro. */
  async barrios() {
    const grupos = await this.prisma.propiedad.groupBy({
      by: ['direccionBarrio'],
      where: { deletedAt: null, archivadaAt: null, direccionBarrio: { not: null } },
      _count: { _all: true },
      orderBy: { direccionBarrio: 'asc' },
    });
    return grupos.map((g) => ({ barrio: g.direccionBarrio!, cantidad: g._count._all }));
  }

  /**
   * Propiedades vinculadas a un Contacto (2026-11-12, punto 4.2 del plan de
   * mejoras): de las que es o fue titular, las de sus contratos y por las
   * que consultó. Desde la ficha del Contacto se entra directo a la
   * propiedad (y a sus documentos), para no duplicar archivos.
   */
  async vinculadasAContacto(contactoId: string) {
    const [titularidades, partes, consultas] = await Promise.all([
      this.prisma.titularidad.findMany({
        where: { contactoId, propiedad: { deletedAt: null } },
        select: { propiedadId: true, porcentaje: true, vigenteHasta: true },
      }),
      this.prisma.contratoParte.findMany({
        where: { contactoId, contrato: { propiedad: { deletedAt: null } } },
        select: { rolEnContrato: { select: { etiqueta: true } }, contrato: { select: { propiedadId: true, tipoContrato: true } } },
      }),
      this.prisma.consulta.findMany({
        where: { contactoId, oferta: { propiedad: { deletedAt: null } } },
        select: { oferta: { select: { propiedadId: true, operacion: { select: { etiqueta: true } } } } },
      }),
    ]);

    const vinculos = new Map<string, { tipo: 'TITULAR' | 'CONTRATO' | 'CONSULTA'; detalle: string }[]>();
    const agregar = (propiedadId: string, vinculo: { tipo: 'TITULAR' | 'CONTRATO' | 'CONSULTA'; detalle: string }) => {
      const lista = vinculos.get(propiedadId) ?? [];
      if (!lista.some((v) => v.tipo === vinculo.tipo && v.detalle === vinculo.detalle)) lista.push(vinculo);
      vinculos.set(propiedadId, lista);
    };
    for (const t of titularidades) {
      agregar(t.propiedadId, {
        tipo: 'TITULAR',
        detalle: `${t.vigenteHasta ? 'Fue titular' : 'Titular'} (${Number(t.porcentaje)}%)`,
      });
    }
    for (const p of partes) {
      const tipo = p.contrato.tipoContrato === 'LOCACION' ? 'locación' : 'venta';
      agregar(p.contrato.propiedadId, { tipo: 'CONTRATO', detalle: `${p.rolEnContrato.etiqueta} en contrato de ${tipo}` });
    }
    for (const c of consultas) {
      if (c.oferta) agregar(c.oferta.propiedadId, { tipo: 'CONSULTA', detalle: `Consultó (${c.oferta.operacion.etiqueta.toLowerCase()})` });
    }
    if (vinculos.size === 0) return [];

    const propiedades = await this.prisma.propiedad.findMany({
      where: { id: { in: [...vinculos.keys()] } },
      select: {
        id: true,
        direccionCalle: true,
        direccionAltura: true,
        direccionUnidad: true,
        direccionBarrio: true,
        estado: true,
        imagenes: { select: { id: true }, orderBy: { orden: 'asc' }, take: 1 },
        _count: { select: { documentos: true } },
      },
      orderBy: { direccionCalle: 'asc' },
    });
    return propiedades.map((p) => ({
      id: p.id,
      direccionCalle: p.direccionCalle,
      direccionAltura: p.direccionAltura,
      direccionUnidad: p.direccionUnidad,
      direccionBarrio: p.direccionBarrio,
      estado: p.estado,
      portadaId: p.imagenes[0]?.id ?? null,
      cantidadDocumentos: p._count.documentos,
      vinculos: vinculos.get(p.id) ?? [],
    }));
  }

  /** Archivar / desarchivar (2026-11-12, solo administrador): sale del listado y de los selectores, nada se borra. */
  async archivar(id: string, archivar: boolean, actorId: string) {
    await this.obtener(id);
    await this.prisma.propiedad.update({
      where: { id },
      data: archivar ? { archivadaAt: new Date(), archivadaPor: actorId } : { archivadaAt: null, archivadaPor: null },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: archivar ? 'propiedad.archivada' : 'propiedad.desarchivada',
      entityType: 'Propiedad',
      entityId: id,
      occurredAt: new Date(),
    });
    return this.obtener(id);
  }

  async obtener(id: string) {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id }, include: INCLUDE_DETALLE });
    if (!propiedad || propiedad.deletedAt) throw new NotFoundException(`Propiedad ${id} no existe.`);
    return propiedad;
  }

  async crear(dto: CrearPropiedadDto, actorId: string) {
    const datos = await this.armarDatos(dto, null, actorId);
    const propiedad = await this.prisma.propiedad.create({
      data: datos as Prisma.PropiedadUncheckedCreateInput,
      include: INCLUDE_DETALLE,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad.creada',
      entityType: 'Propiedad',
      entityId: propiedad.id,
      after: { ...dto },
      occurredAt: new Date(),
    });
    return propiedad;
  }

  async actualizar(id: string, dto: ActualizarPropiedadDto, actorId: string) {
    const actual = await this.obtener(id);
    for (const campo of OBLIGATORIOS) {
      if (dto[campo] === null) throw new BadRequestException(`"${campo}" no puede quedar vacío.`);
    }
    const datos = await this.armarDatos(dto, actual, actorId);
    const propiedad = await this.prisma.propiedad.update({ where: { id }, data: datos, include: INCLUDE_DETALLE });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad.actualizada',
      entityType: 'Propiedad',
      entityId: id,
      before: Object.fromEntries(Object.keys(dto).map((k) => [k, (actual as Record<string, unknown>)[k] ?? null])),
      after: { ...dto },
      occurredAt: new Date(),
    });
    return propiedad;
  }

  /** Cambio de estado comercial — registra cuándo cambió y deja el antes/después en la auditoría. */
  /** Cambia el estado y deja el motivo en la bitácora, en la misma transacción. */
  async cambiarEstado(id: string, estado: EstadoPropiedad, nota: string, actorId: string) {
    const actual = await this.obtener(id);
    if (actual.estado === estado) return actual;
    const [propiedad] = await this.prisma.$transaction([
      this.prisma.propiedad.update({
        where: { id },
        data: { estado, estadoActualizadoEn: new Date() },
        include: INCLUDE_DETALLE,
      }),
      this.prisma.propiedadNota.create({
        data: {
          propiedadId: id,
          tipo: 'CAMBIO_ESTADO',
          texto: nota.trim(),
          estadoAnterior: actual.estado,
          estadoNuevo: estado,
          autorId: actorId,
        },
      }),
    ]);
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad.estado_cambiado',
      entityType: 'Propiedad',
      entityId: id,
      before: { estado: actual.estado },
      after: { estado },
      occurredAt: new Date(),
    });
    return propiedad;
  }

  /**
   * Traduce el DTO a columnas: resuelve los catálogos y valida que las
   * expensas tengan moneda. `actual` es la Propiedad existente en una
   * edición (para validar contra los valores que no cambian).
   */
  private async armarDatos(
    dto: CrearPropiedadDto | ActualizarPropiedadDto,
    actual: { expensasMonto: Prisma.Decimal | null; expensasMonedaId: string | null } | null,
    actorId: string,
  ): Promise<Prisma.PropiedadUncheckedUpdateInput> {
    const datos: Record<string, unknown> = {};
    for (const campo of CAMPOS_DIRECTOS) {
      const valor = dto[campo];
      if (valor !== undefined) datos[campo] = typeof valor === 'string' ? valor.trim() || null : valor;
    }

    if (dto.tipoPropiedadCodigo) {
      datos.tipoPropiedadId = await this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_PROPIEDAD, dto.tipoPropiedadCodigo);
    }
    if (dto.expensasMonedaCodigo !== undefined) {
      datos.expensasMonedaId = dto.expensasMonedaCodigo
        ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.expensasMonedaCodigo)
        : null;
    }

    const montoFinal = dto.expensasMonto !== undefined ? dto.expensasMonto : actual?.expensasMonto ?? null;
    const monedaFinal = datos.expensasMonedaId !== undefined ? datos.expensasMonedaId : actual?.expensasMonedaId ?? null;
    if (montoFinal !== null && monedaFinal === null) {
      throw new BadRequestException('Indicá la moneda de las expensas.');
    }
    if (montoFinal === null && monedaFinal !== null) datos.expensasMonedaId = null;

    if (dto.caracteristicasCodigos !== undefined) {
      const comerciales = dto.caracteristicasCodigos.filter(esCaracteristicaComercial);
      if (comerciales.length) {
        throw new BadRequestException(
          `${comerciales.join(', ')} depende de cada operación: cargalo en la Oferta, no en la Propiedad.`,
        );
      }
      const ids = await Promise.all(
        dto.caracteristicasCodigos.map((c) => this.catalogos.obtenerId(CATALOGO_TIPOS.CARACTERISTICA_PROPIEDAD, c)),
      );
      const nuevas = ids.map((caracteristicaId) => ({ caracteristicaId, createdBy: actorId }));
      // En un alta se crean; en una edición se reemplaza el conjunto entero.
      datos.caracteristicas = actual ? { deleteMany: {}, create: nuevas } : { create: nuevas };
    }

    return datos;
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AmbitoCartera, EstadoLiquidacion, Prisma, TipoMovimientoFinanciero } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import {
  calcularLiquidacion,
  type MonedaLiquidacion,
  rangoDelMes,
} from '../domain/liquidacion-calculo';
import { MovimientosFinancierosService } from './movimientos-financieros.service';

/** Categoría del egreso con el que se le paga al propietario (catálogo `categoria_movimiento_financiero`). */
const CATEGORIA_PAGO_LIQUIDACION = 'liquidacion_propietario';

/**
 * Cobranzas que no son del propietario (2026-12-02): el depósito en garantía
 * (se devuelve al inquilino) y la comisión de Bancora. No entran en la liquidación.
 */
const NO_LIQUIDABLES: Prisma.CobranzaWhereInput = {
  // Anulada con su recibo (2026-12-14): esa plata se devolvió.
  anuladaAt: null,
  concepto: { codigo: { notIn: ['deposito_garantia', 'comision'] } },
};

/** Lo que hace falta del contrato para la comisión de cada cobranza (porcentaje o fija, 2026-12-02). */
const CAMPOS_COMISION = {
  id: true,
  comisionTipo: true,
  comisionPorcentaje: true,
  comisionMonto: true,
  comisionMoneda: { select: { codigo: true } },
} as const;

const INCLUDE_LISTADO = {
  propiedad: {
    select: { id: true, direccionCalle: true, direccionAltura: true, direccionUnidad: true },
  },
  contacto: { select: { id: true, nombreCompleto: true, email: true, telefono: true } },
  moneda: true,
} as const;

const INCLUDE_DETALLE = {
  ...INCLUDE_LISTADO,
  cobranzas: { orderBy: { fechaCobro: 'asc' as const } },
  gastos: { orderBy: { fecha: 'asc' as const } },
  movimiento: {
    select: {
      id: true,
      fecha: true,
      importe: true,
      carteraOrigen: { select: { id: true, nombre: true } },
    },
  },
} as const;

export interface ResultadoGeneracion {
  periodo: string;
  creadas: number;
  actualizadas: number;
  yaCerradas: number;
  omitidas: { propiedadId: string; direccion: string; motivo: string }[];
}

/**
 * Caso de uso: Liquidaciones al propietario (2026-10-10, módulo 3). Período
 * mensual, una por titular y propiedad, generadas en lote. Mientras están en
 * BORRADOR se recalculan (cobranzas o gastos nuevos, moneda, tipo de
 * cambio); al CERRAR el detalle queda congelado (snapshot, invariante 15).
 * El cálculo vive en `domain/liquidacion-calculo.ts`.
 */
@Injectable()
export class LiquidacionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly catalogos: CatalogosService,
    private readonly movimientos: MovimientosFinancierosService,
  ) {}

  listar(filtros: {
    anio?: number;
    mes?: number;
    propiedadId?: string;
    estado?: EstadoLiquidacion;
  }) {
    const periodo =
      filtros.anio && filtros.mes ? rangoDelMes(filtros.anio, filtros.mes).desde : undefined;
    return this.prisma.liquidacion.findMany({
      where: { periodoDesde: periodo, propiedadId: filtros.propiedadId, estado: filtros.estado },
      include: INCLUDE_LISTADO,
      orderBy: [{ periodoDesde: 'desc' }, { propiedad: { direccionCalle: 'asc' } }],
    });
  }

  async obtener(id: string) {
    const liquidacion = await this.prisma.liquidacion.findUnique({
      where: { id },
      include: INCLUDE_DETALLE,
    });
    if (!liquidacion) throw new NotFoundException(`Liquidación ${id} no existe.`);
    return liquidacion;
  }

  /**
   * Genera (o recalcula, si siguen en borrador) las Liquidaciones del mes de
   * todas las propiedades con cobranzas o gastos en ese mes — o de una sola.
   */
  async generarMes(
    anio: number,
    mes: number,
    propiedadId: string | undefined,
    actorId: string,
  ): Promise<ResultadoGeneracion> {
    const { desde, hasta } = rangoDelMes(anio, mes);
    const resultado: ResultadoGeneracion = {
      periodo: desde.toISOString().slice(0, 7),
      creadas: 0,
      actualizadas: 0,
      yaCerradas: 0,
      omitidas: [],
    };

    const propiedadIds = propiedadId
      ? [propiedadId]
      : await this.propiedadesConMovimientos(desde, hasta);
    for (const id of propiedadIds) {
      const propiedad = await this.prisma.propiedad.findUnique({
        where: { id },
        select: { id: true, direccionCalle: true, direccionAltura: true },
      });
      if (!propiedad) throw new NotFoundException(`Propiedad ${id} no existe.`);
      const direccion = `${propiedad.direccionCalle} ${propiedad.direccionAltura}`;

      const titularidades = await this.prisma.titularidad.findMany({
        where: {
          propiedadId: id,
          vigenteDesde: { lte: hasta },
          OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: desde } }],
        },
      });
      if (titularidades.length === 0) {
        resultado.omitidas.push({
          propiedadId: id,
          direccion,
          motivo: 'No tiene propietarios cargados en ese mes.',
        });
        continue;
      }
      // Invariante 32: la composición de titularidad tiene que ser constante en el período. Un cambio
      // de dueño se ve como una titularidad que TERMINA dentro del mes; la que solo EMPIEZA en el mes sin
      // nadie antes es el primer dueño cargado (pasa seguido: se carga con la fecha del día) y es válida.
      const cambiaEnElMes = titularidades.some(
        (t) => t.vigenteHasta !== null && t.vigenteHasta < hasta,
      );
      if (cambiaEnElMes) {
        resultado.omitidas.push({
          propiedadId: id,
          direccion,
          motivo:
            'La titularidad cambió durante el mes; las liquidaciones partidas todavía no están soportadas.',
        });
        continue;
      }

      for (const titularidad of titularidades) {
        const existente = await this.prisma.liquidacion.findUnique({
          where: {
            propiedadId_contactoId_periodoDesde: {
              propiedadId: id,
              contactoId: titularidad.contactoId,
              periodoDesde: desde,
            },
          },
        });
        if (existente && existente.estado !== EstadoLiquidacion.BORRADOR) {
          resultado.yaCerradas++;
          continue;
        }
        const liquidacion =
          existente ??
          (await this.prisma.liquidacion.create({
            data: {
              propiedadId: id,
              contactoId: titularidad.contactoId,
              titularidadId: titularidad.id,
              porcentajeTitularidad: titularidad.porcentaje,
              periodoDesde: desde,
              periodoHasta: hasta,
              monedaId: await this.catalogos.obtenerId(
                CATALOGO_TIPOS.MONEDA,
                await this.monedaSugerida(id, desde, hasta),
              ),
              createdBy: actorId,
              updatedBy: actorId,
            },
          }));
        await this.recalcular(liquidacion.id, actorId);
        if (existente) resultado.actualizadas++;
        else resultado.creadas++;
      }
    }

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'liquidacion.generadas',
      entityType: 'Liquidacion',
      entityId: actorId,
      after: { ...resultado, omitidas: resultado.omitidas.length },
      occurredAt: new Date(),
    });
    return resultado;
  }

  /** Moneda y tipo de cambio de un borrador; recalcula enseguida. */
  async actualizar(
    id: string,
    cambios: { monedaCodigo?: MonedaLiquidacion; tipoCambio?: number | null },
    actorId: string,
  ) {
    const actual = await this.exigirBorrador(id);
    await this.prisma.liquidacion.update({
      where: { id },
      data: {
        monedaId: cambios.monedaCodigo
          ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, cambios.monedaCodigo)
          : undefined,
        tipoCambio: cambios.tipoCambio === undefined ? undefined : cambios.tipoCambio,
        updatedBy: actorId,
      },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'liquidacion.actualizada',
      entityType: 'Liquidacion',
      entityId: id,
      before: { tipoCambio: actual.tipoCambio?.toString() ?? null },
      after: { ...cambios },
      occurredAt: new Date(),
    });
    return this.recalcular(id, actorId);
  }

  /** Recalcula y congela: desde acá el detalle y los totales no cambian más. */
  async cerrar(id: string, actorId: string) {
    await this.exigirBorrador(id);
    const recalculada = await this.recalcular(id, actorId);
    if (recalculada.faltaTipoCambio) {
      throw new BadRequestException(
        'Hay importes en otra moneda: cargá el tipo de cambio antes de cerrar.',
      );
    }
    if (recalculada.cobranzas.length === 0 && recalculada.gastos.length === 0) {
      throw new BadRequestException('La liquidación no tiene cobranzas ni gastos en el período.');
    }
    const cerrada = await this.prisma.liquidacion.update({
      where: { id },
      data: {
        estado: EstadoLiquidacion.CERRADA,
        cerradaAt: new Date(),
        cerradaPor: actorId,
        updatedBy: actorId,
      },
      include: INCLUDE_DETALLE,
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'liquidacion.cerrada',
      entityType: 'Liquidacion',
      entityId: id,
      after: {
        totalBruto: cerrada.totalBruto.toString(),
        totalGastos: cerrada.totalGastos.toString(),
        comision: cerrada.comision.toString(),
        totalNeto: cerrada.totalNeto.toString(),
        moneda: cerrada.moneda.codigo,
      },
      occurredAt: new Date(),
    });
    return cerrada;
  }

  /**
   * Registra el pago al propietario de una Liquidación CERRADA: un EGRESO de
   * Tesorería por el neto, desde una Cartera en la misma moneda, y la
   * Liquidación pasa a PAGADA — todo en una transacción. Si el neto no es
   * positivo no hay plata que mover: queda PAGADA (saldada) sin egreso; lo que
   * el propietario deba se cobra aparte.
   */
  async pagar(id: string, datos: { carteraOrigenId?: string; fecha: string }, actorId: string) {
    const liquidacion = await this.prisma.liquidacion.findUnique({
      where: { id },
      include: {
        moneda: true,
        propiedad: { select: { direccionCalle: true, direccionAltura: true } },
      },
    });
    if (!liquidacion) throw new NotFoundException(`Liquidación ${id} no existe.`);
    if (liquidacion.estado === EstadoLiquidacion.BORRADOR) {
      throw new ConflictException('Cerrá la liquidación antes de registrar el pago.');
    }
    if (liquidacion.estado === EstadoLiquidacion.PAGADA)
      throw new ConflictException('La liquidación ya está pagada.');

    const hayQuePagar = liquidacion.totalNeto.gt(0);
    if (hayQuePagar) {
      if (!datos.carteraOrigenId)
        throw new BadRequestException('Elegí la cartera de la que sale el pago.');
      const cartera = await this.prisma.cartera.findUnique({
        where: { id: datos.carteraOrigenId },
      });
      if (!cartera) throw new NotFoundException(`Cartera ${datos.carteraOrigenId} no existe.`);
      if (cartera.ambito !== AmbitoCartera.EMPRESARIAL) {
        throw new BadRequestException(
          'El pago al propietario sale de una cartera de Bancora (empresarial), no de una personal.',
        );
      }
      if (cartera.monedaId !== liquidacion.monedaId) {
        throw new BadRequestException(
          `La cartera tiene que ser en ${liquidacion.moneda.codigo}, la moneda de la liquidación.`,
        );
      }
    }
    const categoriaId = hayQuePagar
      ? await this.catalogos.obtenerId(
          CATALOGO_TIPOS.CATEGORIA_MOVIMIENTO_FINANCIERO,
          CATEGORIA_PAGO_LIQUIDACION,
        )
      : undefined;
    const periodo = liquidacion.periodoDesde.toISOString().slice(0, 7);

    await this.prisma.$transaction(async (tx) => {
      // El cambio de estado condicionado evita pagar dos veces si llegan dos pedidos juntos.
      const tomada = await tx.liquidacion.updateMany({
        where: { id, estado: EstadoLiquidacion.CERRADA },
        data: {
          estado: EstadoLiquidacion.PAGADA,
          pagadaAt: new Date(),
          pagadaPor: actorId,
          updatedBy: actorId,
        },
      });
      if (tomada.count === 0) throw new ConflictException('La liquidación ya está pagada.');
      if (!hayQuePagar) return;

      const movimiento = await this.movimientos.crearMovimientoEnTx(
        tx,
        {
          tipo: TipoMovimientoFinanciero.EGRESO,
          importe: liquidacion.totalNeto.toNumber(),
          monedaId: liquidacion.monedaId,
          fecha: new Date(datos.fecha),
          carteraOrigenId: datos.carteraOrigenId,
          categoriaId,
          contactoId: liquidacion.contactoId,
          propiedadId: liquidacion.propiedadId,
          concepto: `Liquidación ${periodo} — ${liquidacion.propiedad.direccionCalle} ${liquidacion.propiedad.direccionAltura}`,
          responsableId: actorId,
        },
        { createdBy: actorId },
      );
      await tx.liquidacion.update({ where: { id }, data: { movimientoId: movimiento.id } });
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'liquidacion.pagada',
      entityType: 'Liquidacion',
      entityId: id,
      after: {
        totalNeto: liquidacion.totalNeto.toString(),
        moneda: liquidacion.moneda.codigo,
        carteraOrigenId: hayQuePagar ? datos.carteraOrigenId : null,
        fecha: datos.fecha,
      },
      occurredAt: new Date(),
    });
    return this.obtener(id);
  }

  /** Solo un borrador se puede descartar (se puede volver a generar). */
  async eliminar(id: string, actorId: string) {
    const actual = await this.exigirBorrador(id);
    await this.prisma.liquidacion.delete({ where: { id } });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'liquidacion.borrador_descartado',
      entityType: 'Liquidacion',
      entityId: id,
      before: {
        propiedadId: actual.propiedadId,
        contactoId: actual.contactoId,
        periodo: actual.periodoDesde.toISOString().slice(0, 7),
      },
      occurredAt: new Date(),
    });
  }

  /** Vuelve a leer cobranzas y gastos del período y reescribe el detalle de un borrador. */
  async recalcular(id: string, actorId: string) {
    const liquidacion = await this.exigirBorrador(id);
    const [cobranzas, gastos] = await Promise.all([
      this.prisma.cobranza.findMany({
        where: {
          periodoDevengado: { gte: liquidacion.periodoDesde, lte: liquidacion.periodoHasta },
          ...NO_LIQUIDABLES,
          OR: [
            { contrato: { propiedadId: liquidacion.propiedadId } },
            { alquiler: { contrato: { propiedadId: liquidacion.propiedadId } } },
          ],
        },
        include: {
          moneda: true,
          concepto: true,
          contrato: { select: CAMPOS_COMISION },
          alquiler: { select: { contrato: { select: CAMPOS_COMISION } } },
        },
        orderBy: { fechaCobro: 'asc' },
      }),
      this.prisma.gasto.findMany({
        where: {
          propiedadId: liquidacion.propiedadId,
          fecha: { gte: liquidacion.periodoDesde, lte: liquidacion.periodoHasta },
        },
        include: { moneda: true, categoria: true },
        orderBy: { fecha: 'asc' },
      }),
    ]);

    const contratoDe = (c: (typeof cobranzas)[number]) =>
      c.contrato ?? c.alquiler?.contrato ?? null;
    // Porcentaje solo si el contrato cobra porcentaje; fija y sin comisión → 0 % (la fija va aparte).
    const comisionDe = (c: (typeof cobranzas)[number]) => {
      const k = contratoDe(c);
      return k?.comisionTipo === 'PORCENTAJE'
        ? (k.comisionPorcentaje ?? new Prisma.Decimal(0))
        : new Prisma.Decimal(0);
    };
    const comisionFijaDe = (c: (typeof cobranzas)[number]) => {
      const k = contratoDe(c);
      if (k?.comisionTipo !== 'FIJA' || !k.comisionMonto || !k.comisionMoneda) return null;
      return {
        clave: `${k.id}:${c.periodoDevengado.toISOString().slice(0, 7)}`,
        monto: k.comisionMonto,
        monedaCodigo: k.comisionMoneda.codigo,
      };
    };
    const calculo = calcularLiquidacion({
      moneda: liquidacion.moneda.codigo as MonedaLiquidacion,
      tipoCambio: liquidacion.tipoCambio,
      porcentajeTitularidad: liquidacion.porcentajeTitularidad,
      cobranzas: cobranzas.map((c) => ({
        importe: c.importe,
        monedaCodigo: c.moneda.codigo,
        comisionPorcentaje: comisionDe(c),
        comisionFija: comisionFijaDe(c),
        esCanon: c.concepto.codigo === 'canon',
      })),
      gastos: gastos.map((g) => ({
        importe: g.importe,
        monedaCodigo: g.moneda.codigo,
        porcentajeResponsablePropietario: g.porcentajeResponsablePropietario,
        pagador: g.pagador,
      })),
    });

    await this.prisma.$transaction([
      this.prisma.liquidacionCobranza.deleteMany({ where: { liquidacionId: id } }),
      this.prisma.liquidacionGasto.deleteMany({ where: { liquidacionId: id } }),
      this.prisma.liquidacionCobranza.createMany({
        data: cobranzas.map((c, i) => ({
          liquidacionId: id,
          cobranzaId: c.id,
          fechaCobro: c.fechaCobro,
          concepto: c.concepto.etiqueta,
          importe: c.importe,
          monedaCodigo: c.moneda.codigo,
          importeConvertido: calculo.cobranzas[i]!.importeConvertido,
          importeImputado: calculo.cobranzas[i]!.importeImputado,
          comisionPorcentaje: comisionDe(c),
          comision: calculo.cobranzas[i]!.comision,
        })),
      }),
      this.prisma.liquidacionGasto.createMany({
        data: gastos.map((g, i) => ({
          liquidacionId: id,
          gastoId: g.id,
          fecha: g.fecha,
          concepto: g.categoria?.etiqueta ?? 'Gasto',
          importe: g.importe,
          monedaCodigo: g.moneda.codigo,
          importeConvertido: calculo.gastos[i]!.importeConvertido,
          porcentajeResponsablePropietario: g.porcentajeResponsablePropietario,
          pagador: g.pagador,
          seDescuenta: calculo.gastos[i]!.seDescuenta,
          importeImputado: calculo.gastos[i]!.importeImputado,
        })),
      }),
      this.prisma.liquidacion.update({
        where: { id },
        data: {
          totalBruto: calculo.totalBruto,
          totalGastos: calculo.totalGastos,
          comision: calculo.comision,
          totalNeto: calculo.totalNeto,
          comisionPorcentajeAplicada: calculo.comisionPorcentajeAplicada,
          faltaTipoCambio: calculo.faltaTipoCambio,
          calculadaAt: new Date(),
          updatedBy: actorId,
        },
      }),
    ]);
    return this.obtener(id);
  }

  private async exigirBorrador(id: string) {
    const liquidacion = await this.prisma.liquidacion.findUnique({
      where: { id },
      include: { moneda: true },
    });
    if (!liquidacion) throw new NotFoundException(`Liquidación ${id} no existe.`);
    if (liquidacion.estado !== EstadoLiquidacion.BORRADOR) {
      throw new ConflictException('La liquidación ya está cerrada: su detalle no se modifica.');
    }
    return liquidacion;
  }

  /** Propiedades con cobranzas (por período devengado) o gastos dentro del mes. */
  private async propiedadesConMovimientos(desde: Date, hasta: Date): Promise<string[]> {
    const [cobranzas, gastos] = await Promise.all([
      this.prisma.cobranza.findMany({
        where: { periodoDevengado: { gte: desde, lte: hasta }, ...NO_LIQUIDABLES },
        select: {
          contrato: { select: { propiedadId: true } },
          alquiler: { select: { contrato: { select: { propiedadId: true } } } },
        },
      }),
      this.prisma.gasto.findMany({
        where: { fecha: { gte: desde, lte: hasta } },
        select: { propiedadId: true },
      }),
    ]);
    const ids = new Set<string>();
    for (const c of cobranzas) {
      const id = c.contrato?.propiedadId ?? c.alquiler?.contrato.propiedadId;
      if (id) ids.add(id);
    }
    for (const g of gastos) ids.add(g.propiedadId);
    return [...ids];
  }

  /** La moneda de la mayoría de las cobranzas del período (o de los gastos; si no hay nada o hay empate, pesos). */
  private async monedaSugerida(
    propiedadId: string,
    desde: Date,
    hasta: Date,
  ): Promise<MonedaLiquidacion> {
    const cobranzas = await this.prisma.cobranza.findMany({
      where: {
        periodoDevengado: { gte: desde, lte: hasta },
        ...NO_LIQUIDABLES,
        OR: [{ contrato: { propiedadId } }, { alquiler: { contrato: { propiedadId } } }],
      },
      select: { moneda: { select: { codigo: true } } },
    });
    const fuente = cobranzas.length
      ? cobranzas
      : await this.prisma.gasto.findMany({
          where: { propiedadId, fecha: { gte: desde, lte: hasta } },
          select: { moneda: { select: { codigo: true } } },
        });
    // Se cuentan movimientos, no importes: comparar pesos contra dólares no tiene sentido.
    const cantidad = new Map<string, number>();
    for (const f of fuente) cantidad.set(f.moneda.codigo, (cantidad.get(f.moneda.codigo) ?? 0) + 1);
    // Empate → pesos (antes dependía del orden en que la base devolvía las filas).
    return (cantidad.get('USD') ?? 0) > (cantidad.get('ARS') ?? 0) ? 'USD' : 'ARS';
  }
}

import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoCartera, EstadoCobroProgramado, EstadoRecibo, type Prisma, TipoMovimientoFinanciero } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { primerDiaDelMes } from '../domain/periodo';
import { alquilerDelMes, limitesDelMes } from '../domain/recibo-sugerencias';
import { combinarSaldo } from '../domain/saldo';
import type { CobrarReciboDto, GuardarReciboDto } from '../infrastructure/dto/recibo.dto';

const PROPIEDAD = { select: { id: true, direccionCalle: true, direccionAltura: true, direccionUnidad: true } } as const;

const INCLUDE_LISTADO = {
  propiedad: PROPIEDAD,
  contacto: { select: { id: true, nombreCompleto: true } },
  moneda: true,
} as const;

const INCLUDE_DETALLE = {
  ...INCLUDE_LISTADO,
  contacto: { select: { id: true, nombreCompleto: true, dni: true, cuit: true, telefono: true } },
  metodoPago: true,
  cartera: { select: { id: true, nombre: true } },
  contrato: { select: { id: true, tipoContrato: true } },
  items: {
    include: { concepto: true, cobroProgramado: { select: { id: true, cuota: true, cuotas: true, estado: true } } },
    orderBy: { orden: 'asc' as const },
  },
} as const;

/** Conceptos que no son del alquiler: la cobranza cuelga del contrato, como en "Por cobrar". */
const DEL_CONTRATO = ['deposito_garantia', 'comision'];

/** La API y la base están lejos: más margen que los 5 s de Prisma (mismo criterio que Contratos). */
const TX_LARGA = { timeout: 20_000, maxWait: 10_000 };

/** Candado para numerar: dos emisiones a la vez no toman el mismo número. */
const CANDADO_NUMERO = 7_214_001;

const hoyArgentina = (ahora = new Date()) =>
  new Date(`${new Date(ahora.getTime() - 3 * 3600_000).toISOString().slice(0, 10)}T00:00:00Z`);

/**
 * Recibos de Tesorería (2026-12-14, pedido del usuario). Un recibo junta lo
 * que paga una persona (alquiler, comisión, depósito, expensas…):
 * - BORRADOR: se edita y se descarta; no tiene número.
 * - EMITIDO: toma el número correlativo y ya no se edita.
 * - COBRADO: en una sola operación crea una Cobranza por concepto, con su
 *   movimiento en la caja, y salda las cuotas de "Por cobrar" vinculadas.
 * - ANULADO: conserva el número; si estaba cobrado, anula las cobranzas,
 *   devuelve la plata con movimientos inversos y reabre las cuotas.
 * Sin contrato (un tercero) no hay Cobranza: solo el ingreso en la caja.
 * Es un comprobante interno, no una factura.
 */
@Injectable()
export class RecibosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
  ) {}

  listar(filtros: { estado?: EstadoRecibo; propiedadId?: string }) {
    return this.prisma.recibo.findMany({
      where: { estado: filtros.estado, propiedadId: filtros.propiedadId },
      include: { ...INCLUDE_LISTADO, items: { select: { concepto: { select: { etiqueta: true } } }, orderBy: { orden: 'asc' } } },
      orderBy: [{ fecha: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    });
  }

  async obtener(id: string) {
    const recibo = await this.prisma.recibo.findUnique({ where: { id }, include: INCLUDE_DETALLE });
    if (!recibo) throw new NotFoundException('Ese recibo no existe.');
    return recibo;
  }

  async crear(dto: GuardarReciboDto, actorId: string) {
    const { items, ...datos } = await this.preparar(dto);
    const { id } = await this.prisma.recibo.create({
      data: { ...datos, createdBy: actorId, updatedBy: actorId, items: { create: items } },
      select: { id: true },
    });
    this.auditar('recibo.creado', id, actorId, { ...dto });
    return this.obtener(id);
  }

  async editar(id: string, dto: GuardarReciboDto, actorId: string) {
    const { items, ...datos } = await this.preparar(dto);
    await this.prisma.$transaction(async (tx) => {
      const actual = await this.bloquear(tx, id);
      if (actual.estado !== EstadoRecibo.BORRADOR) throw new ConflictException('El recibo ya está emitido: no se puede editar. Anulalo y hacé uno nuevo.');
      await tx.reciboItem.deleteMany({ where: { reciboId: id } });
      await tx.recibo.update({ where: { id }, data: { ...datos, updatedBy: actorId, items: { create: items } } });
    }, TX_LARGA);
    this.auditar('recibo.editado', id, actorId, { ...dto });
    return this.obtener(id);
  }

  async descartar(id: string, actorId: string) {
    const { count } = await this.prisma.recibo.deleteMany({ where: { id, estado: EstadoRecibo.BORRADOR } });
    if (!count) {
      await this.obtener(id);
      throw new ConflictException('Solo se descarta un borrador. Un recibo emitido se anula.');
    }
    this.auditar('recibo.descartado', id, actorId);
  }

  async emitir(id: string, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      const recibo = await this.bloquear(tx, id);
      if (recibo.estado !== EstadoRecibo.BORRADOR) throw new ConflictException('Ese recibo ya está emitido.');
      await this.numerar(tx, id, actorId);
    }, TX_LARGA);
    this.auditar('recibo.emitido', id, actorId);
    return this.obtener(id);
  }

  async cobrar(id: string, dto: CobrarReciboDto, actorId: string) {
    const metodoPagoId = await this.catalogos.obtenerId(CATALOGO_TIPOS.METODO_PAGO, dto.metodoPagoCodigo);
    const fechaCobro = new Date(`${dto.fechaCobro.slice(0, 10)}T00:00:00Z`);
    await this.prisma.$transaction(async (tx) => {
      const { estado } = await this.bloquear(tx, id);
      if (estado === EstadoRecibo.COBRADO) throw new ConflictException('Ese recibo ya está cobrado.');
      if (estado === EstadoRecibo.ANULADO) throw new ConflictException('Ese recibo está anulado.');
      const numero = estado === EstadoRecibo.BORRADOR ? await this.numerar(tx, id, actorId) : null;

      const recibo = await tx.recibo.findUniqueOrThrow({
        where: { id },
        include: {
          items: { include: { concepto: true }, orderBy: { orden: 'asc' } },
          contrato: { select: { id: true, alquiler: { select: { id: true } } } },
          moneda: true,
        },
      });
      await this.bloquearCartera(tx, dto.carteraId, recibo.monedaId, recibo.moneda.codigo);

      const filas = recibo.items.map((item) => {
        const alquilerId = DEL_CONTRATO.includes(item.concepto.codigo) ? null : (recibo.contrato?.alquiler?.id ?? null);
        return {
          item,
          cobranzaId: recibo.contrato ? randomUUID() : null,
          movimientoId: randomUUID(),
          // Una Cobranza va atada al alquiler o al contrato, nunca a los dos.
          alquilerId,
          contratoId: alquilerId ? null : (recibo.contrato?.id ?? null),
        };
      });
      const cobranzas = filas.flatMap((f) =>
        f.cobranzaId
          ? [
              {
                id: f.cobranzaId,
                alquilerId: f.alquilerId,
                contratoId: f.contratoId,
                importe: f.item.importe,
                monedaId: recibo.monedaId,
                fechaCobro,
                periodoDevengado: f.item.periodo,
                conceptoId: f.item.conceptoId,
                metodoPagoId,
                responsableId: actorId,
                createdBy: actorId,
              },
            ]
          : [],
      );
      if (cobranzas.length) await tx.cobranza.createMany({ data: cobranzas });
      await tx.movimientoFinanciero.createMany({
        data: filas.map((f) => ({
          id: f.movimientoId,
          tipo: TipoMovimientoFinanciero.INGRESO,
          importe: f.item.importe,
          monedaId: recibo.monedaId,
          fecha: fechaCobro,
          carteraDestinoId: dto.carteraId,
          alquilerId: f.alquilerId,
          contratoId: f.contratoId,
          contactoId: recibo.contactoId,
          propiedadId: recibo.propiedadId,
          cobranzaId: f.cobranzaId,
          concepto: `Recibo N.º ${numero ?? recibo.numero} — ${f.item.descripcion ?? f.item.concepto.etiqueta}`,
          responsableId: actorId,
          createdBy: actorId,
        })),
      });
      for (const f of filas) {
        await tx.reciboItem.update({
          where: { id: f.item.id },
          data: { cobranzaId: f.cobranzaId, movimientoId: f.movimientoId },
        });
        if (!f.item.cobroProgramadoId) continue;
        // Condicional: si otro la cobró (o se anuló al editar el contrato), no se cobra dos veces.
        const { count } = await tx.cobroProgramado.updateMany({
          where: { id: f.item.cobroProgramadoId, estado: EstadoCobroProgramado.PENDIENTE, importe: f.item.importe },
          data: { estado: EstadoCobroProgramado.COBRADO, cobranzaId: f.cobranzaId, updatedBy: actorId },
        });
        if (!count)
          throw new ConflictException(
            `La cuota "${f.item.descripcion ?? f.item.concepto.etiqueta}" ya se cobró o cambió en el contrato. Revisá el recibo.`,
          );
      }
      await tx.recibo.update({
        where: { id },
        data: { estado: EstadoRecibo.COBRADO, fechaCobro, carteraId: dto.carteraId, metodoPagoId, updatedBy: actorId },
      });
    }, TX_LARGA);
    this.auditar('recibo.cobrado', id, actorId, { ...dto });
    return this.obtener(id);
  }

  async anular(id: string, motivo: string, actorId: string) {
    await this.prisma.$transaction(async (tx) => {
      const { estado } = await this.bloquear(tx, id);
      if (estado === EstadoRecibo.BORRADOR) throw new ConflictException('Un borrador no se anula: descartalo.');
      if (estado === EstadoRecibo.ANULADO) throw new ConflictException('Ese recibo ya está anulado.');
      if (estado === EstadoRecibo.COBRADO) await this.revertirCobro(tx, id, actorId);
      await tx.recibo.update({
        where: { id },
        data: { estado: EstadoRecibo.ANULADO, anuladoAt: new Date(), motivoAnulacion: motivo.trim(), updatedBy: actorId },
      });
    }, TX_LARGA);
    this.auditar('recibo.anulado', id, actorId, { motivo });
    return this.obtener(id);
  }

  /** Los hechos no se borran: se anula la cobranza y sale un movimiento inverso de la misma caja. */
  private async revertirCobro(tx: Prisma.TransactionClient, id: string, actorId: string) {
    const recibo = await tx.recibo.findUniqueOrThrow({
      where: { id },
      include: {
        moneda: true,
        items: {
          include: {
            cobranza: {
              include: {
                correcciones: { select: { id: true } },
                liquidaciones: { where: { liquidacion: { estado: { not: 'BORRADOR' } } }, select: { id: true } },
              },
            },
          },
        },
      },
    });
    const cobranzas = recibo.items.flatMap((i) => (i.cobranza ? [i.cobranza] : []));
    if (cobranzas.some((c) => c.liquidaciones.length))
      throw new ConflictException('Parte de este recibo ya está en una liquidación cerrada al propietario: no se puede anular.');
    if (cobranzas.some((c) => c.correcciones.length))
      throw new ConflictException('Una cobranza de este recibo tiene una corrección en Tesorería: no se puede anular.');

    const carteraId = recibo.carteraId!;
    await this.bloquearCartera(tx, carteraId, recibo.monedaId, recibo.moneda.codigo);
    const [entro, salio] = await Promise.all([
      tx.movimientoFinanciero.aggregate({ _sum: { importe: true }, where: { carteraDestinoId: carteraId } }),
      tx.movimientoFinanciero.aggregate({ _sum: { importe: true }, where: { carteraOrigenId: carteraId } }),
    ]);
    if (combinarSaldo(entro._sum.importe, salio._sum.importe).lt(recibo.total))
      throw new ConflictException('La caja ya no tiene saldo para devolver este recibo. Pasale fondos desde otra y volvé a anularlo.');

    await tx.cobroProgramado.updateMany({
      where: { cobranzaId: { in: cobranzas.map((c) => c.id) } },
      data: { estado: EstadoCobroProgramado.PENDIENTE, cobranzaId: null, updatedBy: actorId },
    });
    await tx.cobranza.updateMany({ where: { id: { in: cobranzas.map((c) => c.id) } }, data: { anuladaAt: new Date() } });
    const hoy = hoyArgentina();
    await tx.movimientoFinanciero.createMany({
      data: recibo.items.map((i) => ({
        tipo: TipoMovimientoFinanciero.AJUSTE,
        importe: i.importe,
        monedaId: recibo.monedaId,
        fecha: hoy,
        carteraOrigenId: carteraId,
        contactoId: recibo.contactoId,
        propiedadId: recibo.propiedadId,
        cobranzaId: i.cobranzaId,
        ajustaMovimientoId: i.movimientoId,
        concepto: `Anulación del recibo N.º ${recibo.numero}`,
        responsableId: actorId,
        createdBy: actorId,
      })),
    });
  }

  /**
   * Todo lo que se puede cobrar por una propiedad, contrato por contrato:
   * quiénes pagan, el alquiler del mes (menos lo ya cobrado), las expensas y
   * las cuotas pendientes. Avisa si algo ya está en un recibo emitido.
   */
  async sugerencias(propiedadId: string, mes?: string) {
    const periodo = limitesDelMes(mes, hoyArgentina());
    const propiedad = await this.prisma.propiedad.findFirst({
      where: { id: propiedadId, deletedAt: null },
      select: { ...PROPIEDAD.select, expensasMonto: true, expensasMoneda: { select: { codigo: true } } },
    });
    if (!propiedad) throw new NotFoundException('Esa propiedad no existe.');
    const [contratos, cobranzas, emitidos] = await Promise.all([
      this.prisma.contrato.findMany({
        where: { propiedadId },
        include: {
          partes: { include: { contacto: { select: { id: true, nombreCompleto: true } }, rolEnContrato: true } },
          eventos: { where: { tipoEvento: { codigo: 'rescision' } }, select: { id: true } },
          alquiler: { include: { condicionesEconomicas: { include: { moneda: true } } } },
          cobrosProgramados: {
            where: { estado: EstadoCobroProgramado.PENDIENTE },
            include: { concepto: true, moneda: true },
            orderBy: [{ vencimiento: 'asc' }, { cuota: 'asc' }],
          },
        },
        orderBy: { fechaFirma: 'desc' },
      }),
      this.prisma.cobranza.findMany({
        where: {
          anuladaAt: null,
          periodoDevengado: periodo.desde,
          concepto: { codigo: { in: ['canon', 'expensas'] } },
          OR: [{ contrato: { propiedadId } }, { alquiler: { contrato: { propiedadId } } }],
        },
        select: {
          importe: true,
          contratoId: true,
          alquiler: { select: { contratoId: true } },
          moneda: { select: { codigo: true } },
          concepto: { select: { codigo: true } },
        },
      }),
      this.prisma.reciboItem.findMany({
        where: { recibo: { propiedadId, estado: EstadoRecibo.EMITIDO } },
        select: { cobroProgramadoId: true, periodo: true, concepto: { select: { codigo: true } }, recibo: { select: { numero: true, contratoId: true } } },
      }),
    ]);

    const rango = { inquilino: 0, comprador: 0, propietario: 1, vendedor: 1 } as Record<string, number>;
    const resultado = contratos.map((c) => {
      const enCurso =
        !c.eventos.length &&
        (!c.fechaInicio || c.fechaInicio <= periodo.hasta) &&
        (!c.fechaFin || c.fechaFin >= periodo.desde);
      const cobradas = cobranzas.filter((x) => (x.contratoId ?? x.alquiler?.contratoId) === c.id);
      const enRecibo = (codigo: string) =>
        emitidos.find(
          (e) => e.recibo.contratoId === c.id && e.concepto.codigo === codigo && e.periodo.getTime() === periodo.desde.getTime(),
        )?.recibo.numero ?? null;
      const inquilinoId = c.partes.find((p) => p.rolEnContrato.codigo === 'inquilino')?.contactoId ?? null;

      const items = [];
      const canon =
        enCurso && c.alquiler
          ? alquilerDelMes(
              c.alquiler.condicionesEconomicas.map((x) => ({
                monto: Number(x.monto),
                monedaCodigo: x.moneda.codigo,
                vigenteDesde: x.vigenteDesde,
                vigenteHasta: x.vigenteHasta,
              })),
              cobradas.filter((x) => x.concepto.codigo === 'canon').map((x) => ({ importe: Number(x.importe), monedaCodigo: x.moneda.codigo })),
              periodo,
            )
          : null;
      if (canon)
        items.push({
          conceptoCodigo: 'canon',
          descripcion: canon.parcial ? 'Saldo del alquiler' : null,
          periodo: periodo.desde,
          importe: canon.importe,
          monedaCodigo: canon.monedaCodigo,
          contactoId: inquilinoId,
          cobroProgramadoId: null,
          vencimiento: null,
          enRecibo: enRecibo('canon'),
        });
      if (
        enCurso &&
        c.alquiler &&
        propiedad.expensasMonto &&
        propiedad.expensasMonto.gt(0) &&
        !cobradas.some((x) => x.concepto.codigo === 'expensas')
      )
        items.push({
          conceptoCodigo: 'expensas',
          descripcion: null,
          periodo: periodo.desde,
          importe: Number(propiedad.expensasMonto),
          monedaCodigo: propiedad.expensasMoneda?.codigo ?? 'ARS',
          contactoId: inquilinoId,
          cobroProgramadoId: null,
          vencimiento: null,
          enRecibo: enRecibo('expensas'),
        });
      for (const x of c.cobrosProgramados)
        items.push({
          conceptoCodigo: x.concepto.codigo,
          descripcion: x.cuotas > 1 ? `${x.concepto.etiqueta}, cuota ${x.cuota} de ${x.cuotas}` : null,
          periodo: primerDiaDelMes(x.vencimiento.toISOString()),
          importe: Number(x.importe),
          monedaCodigo: x.moneda.codigo,
          contactoId: x.contactoId,
          cobroProgramadoId: x.id,
          vencimiento: x.vencimiento,
          enRecibo: emitidos.find((e) => e.cobroProgramadoId === x.id)?.recibo.numero ?? null,
        });
      return {
        id: c.id,
        tipoContrato: c.tipoContrato,
        fechaFirma: c.fechaFirma,
        enCurso,
        conAlquiler: !!c.alquiler,
        pagadores: c.partes
          .map((p) => ({ id: p.contacto.id, nombre: p.contacto.nombreCompleto, rol: p.rolEnContrato.etiqueta, orden: rango[p.rolEnContrato.codigo] ?? 2 }))
          .sort((a, b) => a.orden - b.orden)
          .map(({ orden: _orden, ...p }) => p),
        items,
      };
    });
    // Los que están en curso, más los viejos a los que todavía les falta cobrar algo.
    const puntos = (c: (typeof resultado)[number]) => (c.enCurso ? 2 : 0) + (c.conAlquiler ? 1 : 0);
    return {
      mes: periodo.desde.toISOString().slice(0, 7),
      contratos: resultado.filter((c) => c.enCurso || c.items.length).sort((a, b) => puntos(b) - puntos(a)),
    };
  }

  /** Valida el recibo entero y resuelve los ids; no toca la base. */
  private async preparar(dto: GuardarReciboDto) {
    const [contacto, contrato, propiedadExiste, cuotas, monedaId, metodoPagoId, cartera, conceptos] = await Promise.all([
      dto.contactoId
        ? this.prisma.contacto.findFirst({ where: { id: dto.contactoId, deletedAt: null }, select: { nombreCompleto: true } })
        : null,
      dto.contratoId ? this.prisma.contrato.findUnique({ where: { id: dto.contratoId }, select: { propiedadId: true } }) : null,
      dto.propiedadId ? this.prisma.propiedad.count({ where: { id: dto.propiedadId, deletedAt: null } }) : 1,
      this.prisma.cobroProgramado.findMany({
        where: { id: { in: dto.items.flatMap((i) => i.cobroProgramadoId ?? []) } },
        include: { concepto: true, moneda: true },
      }),
      this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, dto.monedaCodigo),
      dto.metodoPagoCodigo ? this.catalogos.obtenerId(CATALOGO_TIPOS.METODO_PAGO, dto.metodoPagoCodigo) : null,
      dto.carteraId ? this.prisma.cartera.findUnique({ where: { id: dto.carteraId }, select: { monedaId: true } }) : null,
      Promise.all(
        [...new Set(dto.items.map((i) => i.conceptoCodigo))].map(
          async (codigo) => [codigo, await this.catalogos.obtenerId(CATALOGO_TIPOS.CONCEPTO_COBRANZA, codigo)] as const,
        ),
      ).then((pares) => new Map(pares)),
    ]);
    if (dto.contactoId && !contacto) throw new BadRequestException('La persona que paga no existe.');
    const pagadorNombre = contacto?.nombreCompleto ?? dto.pagadorNombre?.trim();
    if (!pagadorNombre) throw new BadRequestException('Indicá quién paga.');
    if (dto.contratoId && !contrato) throw new BadRequestException('Ese contrato no existe.');
    if (!propiedadExiste) throw new BadRequestException('Esa propiedad no existe.');
    if (contrato && dto.propiedadId && contrato.propiedadId !== dto.propiedadId)
      throw new BadRequestException('El contrato no es de esa propiedad.');
    if (dto.carteraId && cartera?.monedaId !== monedaId)
      throw new BadRequestException('La caja elegida no es de la moneda del recibo.');

    const usadas = new Set<string>();
    const items = dto.items.map((i, orden) => {
      if (i.cobroProgramadoId) {
        const cuota = cuotas.find((c) => c.id === i.cobroProgramadoId);
        if (!cuota || cuota.contratoId !== dto.contratoId) throw new BadRequestException('Una de las cuotas no es de ese contrato.');
        if (usadas.has(cuota.id)) throw new BadRequestException('La misma cuota está dos veces en el recibo.');
        usadas.add(cuota.id);
        if (cuota.estado !== EstadoCobroProgramado.PENDIENTE)
          throw new BadRequestException(`La cuota de ${cuota.concepto.etiqueta.toLowerCase()} ya no está pendiente: sacala del recibo.`);
        if (cuota.moneda.codigo !== dto.monedaCodigo || cuota.concepto.codigo !== i.conceptoCodigo || Number(cuota.importe) !== i.importe)
          throw new BadRequestException('Una cuota se cobra entera, con su concepto y en su moneda.');
      }
      return {
        orden,
        conceptoId: conceptos.get(i.conceptoCodigo)!,
        descripcion: i.descripcion?.trim() || null,
        periodo: primerDiaDelMes(i.periodo),
        importe: i.importe,
        cobroProgramadoId: i.cobroProgramadoId ?? null,
      };
    });
    return {
      fecha: new Date(`${dto.fecha.slice(0, 10)}T00:00:00Z`),
      propiedadId: contrato?.propiedadId ?? dto.propiedadId ?? null,
      contratoId: dto.contratoId ?? null,
      contactoId: dto.contactoId ?? null,
      pagadorNombre,
      monedaId,
      metodoPagoId,
      carteraId: dto.carteraId ?? null,
      observaciones: dto.observaciones?.trim() || null,
      total: items.reduce((s, i) => s + Math.round(i.importe * 100), 0) / 100,
      items,
    };
  }

  /** Bloquea la fila del recibo: cobrar y anular a la vez, o dos veces, se hace en orden. */
  private async bloquear(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM recibos WHERE id = ${id}::uuid FOR UPDATE`;
    const recibo = await tx.recibo.findUnique({ where: { id }, select: { estado: true } });
    if (!recibo) throw new NotFoundException('Ese recibo no existe.');
    return recibo;
  }

  /** Mismo criterio que los demás movimientos: bloquea la caja y exige que esté activa; además, misma moneda. */
  private async bloquearCartera(tx: Prisma.TransactionClient, carteraId: string, monedaId: string, monedaCodigo: string) {
    await tx.$queryRaw`SELECT id FROM carteras WHERE id = ${carteraId}::uuid FOR UPDATE`;
    const cartera = await tx.cartera.findUnique({ where: { id: carteraId }, select: { estado: true, monedaId: true, nombre: true } });
    if (!cartera) throw new BadRequestException('Esa caja no existe.');
    if (cartera.estado !== EstadoCartera.ACTIVA) throw new BadRequestException(`La caja ${cartera.nombre} está inactiva.`);
    if (cartera.monedaId !== monedaId) throw new BadRequestException(`El recibo es en ${monedaCodigo}: elegí una caja de esa moneda.`);
  }

  /** El número se toma recién al emitir, para que los borradores no dejen huecos. */
  private async numerar(tx: Prisma.TransactionClient, id: string, actorId: string) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CANDADO_NUMERO}::bigint)`;
    const { _max } = await tx.recibo.aggregate({ _max: { numero: true } });
    const numero = (_max.numero ?? 0) + 1;
    await tx.recibo.update({
      where: { id },
      data: { numero, estado: EstadoRecibo.EMITIDO, emitidoAt: new Date(), updatedBy: actorId },
    });
    return numero;
  }

  private auditar(action: string, id: string, actorId: string, after?: object) {
    this.audit.record({
      actorId,
      actorType: 'user',
      action,
      entityType: 'Recibo',
      entityId: id,
      after: after ? { ...after } : undefined,
      occurredAt: new Date(),
    });
  }
}

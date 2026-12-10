import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { type Prisma, TipoContrato } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS, ROL_CONTACTO, ROL_EN_CONTRATO } from '@domains/plataforma/domain/catalogo-tipos.const';
import { repartirPorcentaje } from '../domain/propietarios';
import { calcularEstadoContrato, validarPartesMinimas } from '../domain/contrato-estado';
import { TitularidadesService } from './titularidades.service';
import type { ContratoParteDto, CrearContratoDto, DepositoPersonaDto } from '../infrastructure/dto/crear-contrato.dto';
import { armarCuotas } from '@domains/financiero/domain/cuotas';
import type { EditarContratoDto } from '../infrastructure/dto/editar-contrato.dto';
import {
  ComisionInvalidaError,
  errorBeneficiarios,
  resolverComision,
  type ComisionPedida,
} from '../domain/contrato-comision';

/**
 * Alta y edición de contrato hacen muchas consultas dentro de una sola
 * transacción (partes, etiquetas, depósitos, comisión, titularidad). En
 * producción la API (Render) y la base (Supabase, São Paulo) están lejos y
 * Prisma corta una transacción a los 5 s por defecto: eso daba "Internal
 * server error" al cargar contratos (2026-12-10). Más margen, y además todo
 * lo que no necesita la transacción se resuelve antes de abrirla.
 */
const TX_LARGA = { timeout: 20_000, maxWait: 10_000 };

const INCLUDE_CONTRATO = {
  propiedad: { include: { tipoPropiedad: true } },
  partes: { include: { contacto: true, rolEnContrato: true } },
  eventos: { include: { tipoEvento: true }, orderBy: { fecha: 'desc' as const } },
  depositoMoneda: true,
  comisionMoneda: true,
  comisionBeneficiarios: {
    include: { contacto: { select: { id: true, nombreCompleto: true } } },
    orderBy: { porcentaje: 'desc' as const },
  },
  cobrosProgramados: {
    include: {
      concepto: true,
      moneda: true,
      metodoPago: true,
      contacto: { select: { id: true, nombreCompleto: true } },
    },
    orderBy: [{ vencimiento: 'asc' as const }, { cuota: 'asc' as const }],
  },
  alquiler: {
    include: {
      condicionesEconomicas: {
        include: { moneda: true, indiceActualizacion: true },
        orderBy: { vigenteDesde: 'desc' as const },
      },
    },
  },
};

/**
 * Caso de uso: Contrato (docs/01_5_DOMAIN_MODEL.md §1; docs/02_DATABASE_DESIGN.md
 * §6, ampliado v1.3). Deliberadamente no recibe ni persiste importe de
 * alquiler/mecanismo de actualización — eso es responsabilidad exclusiva
 * de Alquiler/AlquilerCondicionEconomica (decisión cerrada, no reabierta).
 */
@Injectable()
export class ContratosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly titularidades: TitularidadesService,
    private readonly audit: AuditService,
  ) {}

  private conEstado<
    T extends {
      fechaInicio: Date | null;
      fechaFin: Date | null;
      eventos: { tipoEvento: { codigo: string } }[];
    },
  >(contrato: T) {
    return { ...contrato, estado: calcularEstadoContrato(contrato) };
  }

  listarPorPropiedad(propiedadId: string) {
    return this.prisma.contrato
      .findMany({
        where: { propiedadId },
        include: INCLUDE_CONTRATO,
        orderBy: { fechaFirma: 'desc' },
      })
      .then((contratos) => contratos.map((c) => this.conEstado(c)));
  }

  async obtener(id: string) {
    const contrato = await this.prisma.contrato.findUnique({
      where: { id },
      include: INCLUDE_CONTRATO,
    });
    if (!contrato) throw new NotFoundException(`Contrato ${id} no existe.`);
    return this.conEstado(contrato);
  }

  /**
   * Valida las partes de un contrato y resuelve sus roles. Reglas:
   * - Locación: al menos un Propietario y un Inquilino (venta: Vendedor y Comprador).
   * - Cada Propietario (o Vendedor) tiene que ser titular de la propiedad
   *   (2026-12-02, error de "Morel 8035, 2"): vale si lo es hoy o lo era al
   *   inicio del contrato — antes se exigía a la fecha de firma, y un
   *   propietario cargado hoy en el panel bloqueaba un contrato firmado antes.
   *   El error dice los nombres, no los ids.
   */
  private async validarPartes(
    propiedadId: string,
    tipoContrato: TipoContrato,
    partes: ContratoParteDto[],
    fechaReferencia: Date,
  ) {
    const contactoIds = [...new Set(partes.map((p) => p.contactoId))];
    const contactos = await this.prisma.contacto.findMany({
      where: { id: { in: contactoIds }, deletedAt: null },
      select: { id: true, nombreCompleto: true },
    });
    if (contactos.length !== contactoIds.length) {
      throw new BadRequestException(
        'Alguno de los contactos indicados como parte del contrato no existe.',
      );
    }
    const repetidas = partes.filter(
      (p, i) =>
        partes.findIndex((q) => q.contactoId === p.contactoId && q.rolCodigo === p.rolCodigo) !== i,
    );
    if (repetidas.length)
      throw new BadRequestException('Una misma persona figura dos veces con el mismo rol.');

    const rolesIds = await Promise.all(
      partes.map(async (parte) => ({
        contactoId: parte.contactoId,
        rolCodigo: parte.rolCodigo,
        rolId: await this.catalogos.obtenerId(CATALOGO_TIPOS.ROL_EN_CONTRATO, parte.rolCodigo),
      })),
    );

    const validacionPartes = validarPartesMinimas(
      tipoContrato,
      rolesIds.map((r) => r.rolCodigo),
    );
    if (!validacionPartes.valido) throw new BadRequestException(validacionPartes.motivo);

    const rolPropietarioCodigo =
      tipoContrato === TipoContrato.LOCACION
        ? ROL_EN_CONTRATO.PROPIETARIO
        : ROL_EN_CONTRATO.VENDEDOR;
    const propietarios = rolesIds
      .filter((r) => r.rolCodigo === rolPropietarioCodigo)
      .map((r) => r.contactoId);
    if (propietarios.length > 0) {
      const [aLaFecha, hoy] = await Promise.all([
        this.titularidades.contactosConTitularidadVigente(propiedadId, fechaReferencia),
        this.titularidades.contactosConTitularidadVigente(propiedadId, new Date()),
      ]);
      const sinTitularidad = propietarios.filter((id) => !aLaFecha.has(id) && !hoy.has(id));
      if (sinTitularidad.length > 0) {
        const nombres = sinTitularidad.map(
          (id) => contactos.find((c) => c.id === id)?.nombreCompleto ?? id,
        );
        throw new BadRequestException(
          `${nombres.join(', ')} no ${nombres.length === 1 ? 'figura' : 'figuran'} como propietario de esta propiedad. Revisá los propietarios (botón "Editar propietarios") y volvé a guardar.`,
        );
      }
    }
    return rolesIds;
  }

  private async datosComision(pedida: ComisionPedida, esLocacion: boolean) {
    let comision;
    try {
      comision = resolverComision(pedida, esLocacion);
    } catch (error) {
      if (error instanceof ComisionInvalidaError) throw new BadRequestException(error.message);
      throw error;
    }
    return {
      comisionTipo: comision.comisionTipo,
      comisionPorcentaje: comision.comisionPorcentaje,
      comisionMonto: comision.comisionMonto,
      comisionMonedaId: comision.comisionMonedaCodigo
        ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, comision.comisionMonedaCodigo)
        : null,
      comisionPagador: comision.comisionPagador,
    };
  }

  /**
   * Agenda de cobros del contrato (2026-12-02): el depósito de cada persona
   * en sus cuotas y la comisión única. Cada cuota es un `CobroProgramado`
   * que Tesorería salda al registrar la cobranza. Devuelve el total del
   * depósito (si todo está en una misma moneda) para el resumen del contrato.
   */
  private async programarCobros(
    tx: Prisma.TransactionClient,
    contratoId: string,
    entrada: {
      depositos: DepositoPersonaDto[];
      comision: { tipo: string; monto: number | null; monedaId: string | null; pagadorId: string | null; vencimiento: Date } | null;
    },
    ids: Awaited<ReturnType<ContratosService['idsCobros']>>,
    actorId: string,
  ) {
    const filas = entrada.depositos.flatMap((d) => {
      let cuotas;
      try {
        cuotas = armarCuotas(d.importe, d.cuotas, d.primerVencimiento.slice(0, 10));
      } catch (error) {
        throw new BadRequestException(error instanceof Error ? error.message : 'Cuotas del depósito inválidas.');
      }
      return cuotas.map((q) => ({
        contratoId,
        contactoId: d.contactoId,
        conceptoId: ids.deposito!,
        cuota: q.cuota,
        cuotas: q.cuotas,
        importe: q.importe,
        monedaId: ids.moneda.get(d.monedaCodigo)!,
        metodoPagoId: d.metodoPagoCodigo ? ids.metodo.get(d.metodoPagoCodigo)! : null,
        vencimiento: new Date(`${q.vencimiento}T00:00:00Z`),
        createdBy: actorId,
        updatedBy: actorId,
      }));
    });
    if (filas.length) await tx.cobroProgramado.createMany({ data: filas });
    const c = entrada.comision;
    if (c && c.tipo === 'UNICA' && c.monto && c.monedaId && c.pagadorId && ids.comision) {
      await tx.cobroProgramado.create({
        data: {
          contratoId,
          contactoId: c.pagadorId,
          conceptoId: ids.comision,
          cuota: 1,
          cuotas: 1,
          importe: c.monto,
          monedaId: c.monedaId,
          vencimiento: c.vencimiento,
          createdBy: actorId,
          updatedBy: actorId,
        },
      });
    }
  }

  /** Ids de catálogo que usa la agenda de cobros: se buscan antes de abrir la transacción. */
  private async idsCobros(depositos: DepositoPersonaDto[], conComisionUnica: boolean) {
    const id = (tipo: string, codigo: string) => this.catalogos.obtenerId(tipo, codigo);
    const monedas = [...new Set(depositos.map((d) => d.monedaCodigo))];
    const metodos = [...new Set(depositos.flatMap((d) => (d.metodoPagoCodigo ? [d.metodoPagoCodigo] : [])))];
    const [deposito, comision, monedaIds, metodoIds] = await Promise.all([
      depositos.length ? id(CATALOGO_TIPOS.CONCEPTO_COBRANZA, 'deposito_garantia') : null,
      conComisionUnica ? id(CATALOGO_TIPOS.CONCEPTO_COBRANZA, 'comision') : null,
      Promise.all(monedas.map(async (codigo) => [codigo, await id(CATALOGO_TIPOS.MONEDA, codigo)] as const)),
      Promise.all(metodos.map(async (codigo) => [codigo, await id(CATALOGO_TIPOS.METODO_PAGO, codigo)] as const)),
    ]);
    return { deposito, comision, moneda: new Map(monedaIds), metodo: new Map(metodoIds) };
  }

  /** Quiénes se quedan con la comisión (2026-12-10): partes que suman 100 % y contactos que existen. */
  private async validarBeneficiarios(lista: { contactoId: string; porcentaje: number }[] | undefined) {
    if (!lista?.length) return [];
    const error = errorBeneficiarios(lista);
    if (error) throw new BadRequestException(error);
    const existen = await this.prisma.contacto.count({
      where: { id: { in: lista.map((b) => b.contactoId) }, deletedAt: null },
    });
    if (existen !== lista.length) throw new BadRequestException('Alguna de las personas de la comisión no existe.');
    return lista;
  }

  /** Total del depósito para el resumen del contrato: suma si todo está en una moneda; si no, nada. */
  private totalDeposito(depositos: DepositoPersonaDto[]) {
    if (!depositos.length) return null;
    const monedas = new Set(depositos.map((d) => d.monedaCodigo));
    if (monedas.size !== 1) return null;
    return { importe: Math.round(depositos.reduce((s, d) => s + d.importe, 0) * 100) / 100, monedaCodigo: depositos[0]!.monedaCodigo };
  }

  /** Depósitos: cada persona tiene que ser parte del contrato (inquilino, garante, comprador…). */
  private validarDepositos(depositos: DepositoPersonaDto[], partes: { contactoId: string }[]) {
    const ids = new Set(partes.map((p) => p.contactoId));
    if (depositos.some((d) => !ids.has(d.contactoId))) {
      throw new BadRequestException('El depósito tiene que ser de alguien que es parte del contrato.');
    }
  }

  /** Quién paga la comisión única: el primer inquilino/comprador, o el primer propietario/vendedor. */
  private pagadorDeComision(pagador: string | null, partes: { contactoId: string; rolCodigo: string }[]) {
    if (!pagador) return null;
    const roles = pagador === 'INQUILINO' ? ['inquilino', 'comprador'] : ['propietario', 'vendedor'];
    return partes.find((p) => roles.includes(p.rolCodigo))?.contactoId ?? null;
  }

  /**
   * Cada parte adquiere la etiqueta de su rol (Inquilino, Garante,
   * Comprador…) si todavía no la tiene vigente (2026-11-24), igual que el
   * titular adquiere Propietario. Los códigos coinciden entre los dos catálogos.
   */
  private async etiquetarPartes(
    tx: Prisma.TransactionClient,
    partes: { contactoId: string; rolCodigo: string }[],
    desde: Date,
    actorId: string,
  ) {
    if (!partes.length) return;
    const etiquetas = await tx.catalogoValor.findMany({
      where: { codigo: { in: [...new Set(partes.map((p) => p.rolCodigo))] }, catalogoTipo: { codigo: CATALOGO_TIPOS.ROL_CONTACTO } },
      select: { id: true, codigo: true },
    });
    const idPorCodigo = new Map(etiquetas.map((e) => [e.codigo, e.id]));
    const pares = partes.flatMap((p) => {
      const rolId = idPorCodigo.get(p.rolCodigo);
      return rolId ? [{ contactoId: p.contactoId, rolId }] : [];
    });
    if (!pares.length) return;
    const yaTienen = await tx.asignacionRol.findMany({
      where: { vigenteHasta: null, OR: pares },
      select: { contactoId: true, rolId: true },
    });
    const clave = (p: { contactoId: string; rolId: string }) => `${p.contactoId}:${p.rolId}`;
    const tienen = new Set(yaTienen.map(clave));
    const nuevas = [...new Map(pares.filter((p) => !tienen.has(clave(p))).map((p) => [clave(p), p])).values()];
    if (nuevas.length) {
      await tx.asignacionRol.createMany({
        data: nuevas.map((p) => ({ ...p, vigenteDesde: desde, createdBy: actorId, updatedBy: actorId })),
      });
    }
  }

  /**
   * Compraventa (2026-12-02, pedido del usuario): al cargarla, los
   * compradores pasan a ser los propietarios en la ficha. Las titularidades
   * de los vendedores se cierran el día anterior a la venta y el porcentaje
   * que tenían se reparte en partes iguales entre los compradores (que
   * reciben la etiqueta Propietario). Los copropietarios que no venden siguen.
   */
  private async transferirTitularidad(
    tx: Prisma.TransactionClient,
    propiedadId: string,
    partes: { contactoId: string; rolCodigo: string }[],
    fecha: Date,
    rolPropietarioId: string,
    actorId: string,
  ) {
    const vendedores = partes.filter((p) => p.rolCodigo === ROL_EN_CONTRATO.VENDEDOR).map((p) => p.contactoId);
    const compradores = [...new Set(partes.filter((p) => p.rolCodigo === ROL_EN_CONTRATO.COMPRADOR).map((p) => p.contactoId))];
    const vendidas = await tx.titularidad.findMany({
      where: { propiedadId, contactoId: { in: vendedores }, vigenteHasta: null },
    });
    if (!vendidas.length || !compradores.length) return;
    const total = vendidas.reduce((s, t) => s + Number(t.porcentaje), 0);
    const diaAnterior = new Date(fecha.getTime() - 86_400_000);
    for (const t of vendidas) {
      await tx.titularidad.update({
        where: { id: t.id },
        data: { vigenteHasta: diaAnterior < t.vigenteDesde ? t.vigenteDesde : diaAnterior, updatedBy: actorId },
      });
    }
    const partesNuevas = repartirPorcentaje(total, compradores.length);
    for (const [i, contactoId] of compradores.entries()) {
      await tx.titularidad.create({
        data: { propiedadId, contactoId, porcentaje: partesNuevas[i]!, vigenteDesde: fecha, createdBy: actorId, updatedBy: actorId },
      });
      const tiene = await tx.asignacionRol.findFirst({
        where: { contactoId, rolId: rolPropietarioId, vigenteHasta: null },
        select: { id: true },
      });
      if (!tiene) {
        await tx.asignacionRol.create({
          data: { contactoId, rolId: rolPropietarioId, vigenteDesde: fecha, createdBy: actorId, updatedBy: actorId },
        });
      }
    }
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad.titularidad_transferida',
      entityType: 'Propiedad',
      entityId: propiedadId,
      before: { titulares: vendidas.map((t) => ({ contactoId: t.contactoId, porcentaje: t.porcentaje.toString() })) },
      after: { titulares: compradores.map((contactoId, i) => ({ contactoId, porcentaje: partesNuevas[i] })) },
      occurredAt: new Date(),
    });
  }

  async crear(dto: CrearContratoDto, actorId: string) {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: dto.propiedadId } });
    if (!propiedad || propiedad.deletedAt)
      throw new NotFoundException(`Propiedad ${dto.propiedadId} no existe.`);
    if ((dto.depositoImporte === undefined) !== (dto.depositoMonedaCodigo === undefined)) {
      throw new BadRequestException(
        'El depósito va con su moneda: si se informa uno, el otro también.',
      );
    }

    const fechaFirma = new Date(dto.fechaFirma);
    const fechaInicio = dto.fechaInicio ? new Date(dto.fechaInicio) : null;
    const comision = await this.datosComision(dto, dto.tipoContrato === TipoContrato.LOCACION);
    const rolesIds = await this.validarPartes(
      dto.propiedadId,
      dto.tipoContrato,
      dto.partes,
      fechaInicio ?? fechaFirma,
    );
    const depositos = dto.depositos ?? [];
    this.validarDepositos(depositos, rolesIds);
    const total = this.totalDeposito(depositos);
    const depositoImporte = total?.importe ?? dto.depositoImporte;
    const depositoMonedaCodigo = total?.monedaCodigo ?? dto.depositoMonedaCodigo;
    const depositoMonedaId = depositoMonedaCodigo
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, depositoMonedaCodigo)
      : undefined;
    const beneficiarios = comision.comisionTipo === 'NINGUNA' ? [] : await this.validarBeneficiarios(dto.comisionBeneficiarios);
    const ids = await this.idsCobros(depositos, comision.comisionTipo === 'UNICA');
    const rolPropietarioId =
      dto.tipoContrato === TipoContrato.VENTA
        ? await this.catalogos.obtenerId(CATALOGO_TIPOS.ROL_CONTACTO, ROL_CONTACTO.PROPIETARIO)
        : null;

    const contratoId = await this.prisma.$transaction(async (tx) => {
      const creado = await tx.contrato.create({
        data: {
          tipoContrato: dto.tipoContrato,
          propiedadId: dto.propiedadId,
          fechaFirma,
          fechaInicio: fechaInicio ?? undefined,
          fechaFin: dto.fechaFin ? new Date(dto.fechaFin) : undefined,
          depositoImporte,
          depositoMonedaId,
          ...comision,
          createdBy: actorId,
          updatedBy: actorId,
          comisionBeneficiarios: {
            create: beneficiarios.map((b) => ({ contactoId: b.contactoId, porcentaje: b.porcentaje, createdBy: actorId })),
          },
          partes: {
            create: rolesIds.map((r) => ({
              contactoId: r.contactoId,
              rolEnContratoId: r.rolId,
              createdBy: actorId,
            })),
          },
        },
        select: { id: true },
      });
      await this.etiquetarPartes(tx, rolesIds, fechaInicio ?? fechaFirma, actorId);
      if (dto.tipoContrato === TipoContrato.VENTA) {
        await this.transferirTitularidad(tx, dto.propiedadId, rolesIds, fechaInicio ?? fechaFirma, rolPropietarioId!, actorId);
      }
      await this.programarCobros(
        tx,
        creado.id,
        {
          depositos,
          comision: {
            tipo: comision.comisionTipo,
            monto: comision.comisionMonto,
            monedaId: comision.comisionMonedaId,
            pagadorId: this.pagadorDeComision(comision.comisionPagador, rolesIds),
            vencimiento: fechaFirma,
          },
        },
        ids,
        actorId,
      );
      return creado.id;
    }, TX_LARGA);
    const contrato = await this.prisma.contrato.findUniqueOrThrow({ where: { id: contratoId }, include: INCLUDE_CONTRATO });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'contrato.creado',
      entityType: 'Contrato',
      entityId: contrato.id,
      after: {
        propiedadId: dto.propiedadId,
        tipoContrato: dto.tipoContrato,
        partes: dto.partes,
        comision: comision.comisionTipo,
      },
      occurredAt: new Date(),
    });
    return this.conEstado(contrato);
  }

  /**
   * Editar un contrato (2026-12-02): fechas, depósito, comisión y partes
   * (sumar o sacar inquilinos, garantes…). Lo que no se manda no cambia. Las
   * partes, si vienen, son la lista completa; el antes y el después quedan
   * en la auditoría.
   */
  async editar(id: string, dto: EditarContratoDto, actorId: string) {
    const actual = await this.prisma.contrato.findUnique({
      where: { id },
      include: { partes: { include: { rolEnContrato: true } }, comisionMoneda: true },
    });
    if (!actual) throw new NotFoundException(`Contrato ${id} no existe.`);
    const esLocacion = actual.tipoContrato === TipoContrato.LOCACION;

    const fechaFirma = dto.fechaFirma ? new Date(dto.fechaFirma) : actual.fechaFirma;
    const fechaInicio =
      dto.fechaInicio === undefined
        ? actual.fechaInicio
        : dto.fechaInicio
          ? new Date(dto.fechaInicio)
          : null;
    const fechaFin =
      dto.fechaFin === undefined ? actual.fechaFin : dto.fechaFin ? new Date(dto.fechaFin) : null;
    if (fechaInicio && fechaFin && fechaFin < fechaInicio)
      throw new BadRequestException('La fecha de fin no puede ser anterior a la de inicio.');

    const tocaComision =
      dto.comisionTipo !== undefined || dto.comisionPorcentaje !== undefined || dto.comisionMonto !== undefined || dto.comisionPagador !== undefined;
    const comision = tocaComision ? await this.datosComision(dto, esLocacion) : {};
    // Sin comisión no queda nadie asignado; si no, la lista que llega reemplaza a la anterior.
    const beneficiarios =
      tocaComision && (comision as { comisionTipo?: string }).comisionTipo === 'NINGUNA'
        ? []
        : dto.comisionBeneficiarios !== undefined
          ? await this.validarBeneficiarios(dto.comisionBeneficiarios)
          : undefined;
    const totalDeposito = dto.depositos ? this.totalDeposito(dto.depositos) : null;
    const totalDepositoMonedaId = totalDeposito
      ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, totalDeposito.monedaCodigo)
      : null;
    const ids = await this.idsCobros(
      dto.depositos ?? [],
      tocaComision && (comision as { comisionTipo?: string }).comisionTipo === 'UNICA',
    );

    let deposito:
      { depositoImporte: number | null; depositoMonedaId: string | null } | Record<string, never> =
      {};
    if (dto.depositoImporte !== undefined) {
      if (dto.depositoImporte === null)
        deposito = { depositoImporte: null, depositoMonedaId: null };
      else {
        if (!dto.depositoMonedaCodigo)
          throw new BadRequestException('El depósito va con su moneda.');
        deposito = {
          depositoImporte: dto.depositoImporte,
          depositoMonedaId: await this.catalogos.obtenerId(
            CATALOGO_TIPOS.MONEDA,
            dto.depositoMonedaCodigo,
          ),
        };
      }
    }

    const rolesIds = dto.partes
      ? await this.validarPartes(
          actual.propiedadId,
          actual.tipoContrato,
          dto.partes,
          fechaInicio ?? fechaFirma,
        )
      : null;
    const clave = (p: { contactoId: string; rolCodigo: string }) =>
      `${p.contactoId}:${p.rolCodigo}`;
    const antes = actual.partes.map((p) => ({
      id: p.id,
      contactoId: p.contactoId,
      rolCodigo: p.rolEnContrato.codigo,
    }));

    const contrato = await this.prisma.$transaction(async (tx) => {
      if (rolesIds) {
        const nuevas = new Set(rolesIds.map(clave));
        const viejas = new Set(antes.map(clave));
        const sacar = antes.filter((p) => !nuevas.has(clave(p)));
        const agregar = rolesIds.filter((r) => !viejas.has(clave(r)));
        if (sacar.length)
          await tx.contratoParte.deleteMany({ where: { id: { in: sacar.map((p) => p.id) } } });
        if (agregar.length) {
          await tx.contratoParte.createMany({
            data: agregar.map((r) => ({
              contratoId: id,
              contactoId: r.contactoId,
              rolEnContratoId: r.rolId,
              createdBy: actorId,
            })),
          });
          await this.etiquetarPartes(tx, agregar, fechaInicio ?? fechaFirma, actorId);
        }
      }
      // Depósitos o comisión cambiados: lo pendiente de ese concepto se anula y se vuelve a programar.
      const anular = async (codigo: string) => {
        await tx.cobroProgramado.updateMany({
          where: { contratoId: id, estado: 'PENDIENTE', concepto: { codigo } },
          data: { estado: 'ANULADO', updatedBy: actorId },
        });
      };
      const partesFinales = rolesIds ?? antes.map((p) => ({ contactoId: p.contactoId, rolCodigo: p.rolCodigo }));
      let depositoResumen = {};
      if (dto.depositos) {
        this.validarDepositos(dto.depositos, partesFinales);
        await anular('deposito_garantia');
        depositoResumen = { depositoImporte: totalDeposito?.importe ?? null, depositoMonedaId: totalDepositoMonedaId };
      }
      if (tocaComision) await anular('comision');
      const c = comision as Partial<Awaited<ReturnType<ContratosService['datosComision']>>>;
      await this.programarCobros(
        tx,
        id,
        {
          depositos: dto.depositos ?? [],
          comision:
            tocaComision && c.comisionTipo
              ? {
                  tipo: c.comisionTipo,
                  monto: c.comisionMonto ?? null,
                  monedaId: c.comisionMonedaId ?? null,
                  pagadorId: this.pagadorDeComision(c.comisionPagador ?? null, partesFinales),
                  vencimiento: fechaFirma,
                }
              : null,
        },
        ids,
        actorId,
      );
      if (beneficiarios !== undefined) {
        await tx.contratoComisionBeneficiario.deleteMany({ where: { contratoId: id } });
        if (beneficiarios.length) {
          await tx.contratoComisionBeneficiario.createMany({
            data: beneficiarios.map((b) => ({ contratoId: id, contactoId: b.contactoId, porcentaje: b.porcentaje, createdBy: actorId })),
          });
        }
      }
      return tx.contrato.update({
        where: { id },
        data: { fechaFirma, fechaInicio, fechaFin, ...deposito, ...depositoResumen, ...comision, updatedBy: actorId },
        include: INCLUDE_CONTRATO,
      });
    }, TX_LARGA);

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'contrato.editado',
      entityType: 'Contrato',
      entityId: id,
      before: {
        fechaFirma: actual.fechaFirma,
        fechaInicio: actual.fechaInicio,
        fechaFin: actual.fechaFin,
        comisionTipo: actual.comisionTipo,
        comisionPorcentaje: actual.comisionPorcentaje?.toString() ?? null,
        comisionMonto: actual.comisionMonto?.toString() ?? null,
        depositoImporte: actual.depositoImporte?.toString() ?? null,
        partes: antes.map(({ contactoId, rolCodigo }) => ({ contactoId, rolCodigo })),
      },
      after: { ...dto },
      occurredAt: new Date(),
    });
    return this.conEstado(contrato);
  }
}

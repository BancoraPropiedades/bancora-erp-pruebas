import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EstadoPropiedad, Prisma } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import type { EnvConfig } from '@infrastructure/config/env.schema';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import {
  AccionDiferenciaInvalidaError,
  leerClave,
  quitarDiferencias,
  validarAccion,
  type AccionDiferenciaWeb,
} from '../domain/diferencias-web';
import type { PropiedadMapeada } from '../domain/feed-glassprop.mapeo';
import { ImportacionFeedService, type DiagnosticoFeed } from './importacion-feed.service';
import { OfertasService } from './ofertas.service';
import { PropiedadesService } from './propiedades.service';

/** La lectura de la web se reutiliza un rato: aplicar varias diferencias seguidas no vuelve a leerla cada vez. */
const VIGENCIA_LECTURA_MS = 20 * 60_000;
/** Cuántas revisiones se guardan. */
const REVISIONES_GUARDADAS = 20;
/** La revisión automática corre una vez por noche, a esta hora de Argentina. */
const HORA_REVISION_NOCTURNA = 5;
const CHEQUEO_MS = 15 * 60_000;

export type RevisionWebDto = DiagnosticoFeed & { id: string; automatica: boolean; pendientes: number };

const ETIQUETA_ESTADO: Record<string, string> = {
  DISPONIBLE: 'disponible',
  RESERVADA: 'reservada',
  VENDIDA: 'vendida',
  ALQUILADA: 'alquilada',
  RETIRADA: 'retirada',
};

/**
 * Cambios en la web (2026-11-17, punto 6.2 del plan de mejoras, segunda
 * parte). Sobre el diagnóstico de `ImportacionFeedService`:
 * - guarda cada revisión (la última se muestra sin volver a leer la web);
 * - corre sola todas las noches y, si hay diferencias, avisa en la campana
 *   de los administradores;
 * - aplica cada diferencia cuando el administrador lo decide (importar,
 *   tomar el precio de la web, cambiar el estado, archivar) o la ignora.
 * Nunca se aplica nada solo: los precios editados en Bancora no se pisan a ciegas.
 */
@Injectable()
export class DiferenciasWebService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DiferenciasWebService.name);
  private timer: NodeJS.Timeout | null = null;
  private lectura: { web: Map<string, PropiedadMapeada>; en: number } | null = null;
  private readonly esTest: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly importacion: ImportacionFeedService,
    private readonly propiedades: PropiedadesService,
    private readonly ofertas: OfertasService,
    config: ConfigService<EnvConfig, true>,
  ) {
    this.esTest = config.get('NODE_ENV', { infer: true }) === 'test';
  }

  onModuleInit(): void {
    if (this.esTest) return;
    this.timer = setInterval(() => void this.revisionNocturna(), CHEQUEO_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Si son las 5 en Argentina y hoy todavía no corrió, revisa. Visible para los tests. */
  async revisionNocturna(ahora = new Date()): Promise<boolean> {
    const local = new Date(ahora.getTime() - 3 * 3600_000);
    if (local.getUTCHours() !== HORA_REVISION_NOCTURNA) return false;
    const inicioDelDia = new Date(`${local.toISOString().slice(0, 10)}T03:00:00Z`);
    const yaCorrio = await this.prisma.revisionWeb.count({ where: { automatica: true, revisadaEn: { gte: inicioDelDia } } });
    if (yaCorrio) return false;
    try {
      const r = await this.revisar(true);
      this.logger.log(`Revisión nocturna de la web: ${r.pendientes} diferencias.`);
      return true;
    } catch (error) {
      this.logger.warn(`La revisión nocturna de la web falló: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  /** Lee la web, compara, saca lo ignorado y guarda la revisión. */
  async revisar(automatica: boolean): Promise<RevisionWebDto> {
    const web = await this.importacion.leerWeb();
    this.lectura = { web, en: Date.now() };
    const crudo = await this.importacion.diagnosticar(web);
    const ignoradas = new Set((await this.prisma.diferenciaWebIgnorada.findMany({ select: { clave: true } })).map((i) => i.clave));
    const { diagnostico, pendientes } = quitarDiferencias(crudo, ignoradas);
    const guardada = await this.prisma.revisionWeb.create({
      data: { automatica, diferencias: pendientes, resultado: diagnostico as unknown as Prisma.InputJsonValue, revisadaEn: diagnostico.revisadoEn },
    });
    const viejas = await this.prisma.revisionWeb.findMany({ orderBy: { revisadaEn: 'desc' }, skip: REVISIONES_GUARDADAS, select: { id: true } });
    if (viejas.length) await this.prisma.revisionWeb.deleteMany({ where: { id: { in: viejas.map((v) => v.id) } } });
    return { ...diagnostico, id: guardada.id, automatica, pendientes };
  }

  /** La última revisión guardada (sin leer la web); `null` si nunca se revisó. */
  async ultima(): Promise<RevisionWebDto | null> {
    const r = await this.prisma.revisionWeb.findFirst({ orderBy: { revisadaEn: 'desc' } });
    if (!r) return null;
    return { ...(r.resultado as unknown as DiagnosticoFeed), id: r.id, automatica: r.automatica, pendientes: r.diferencias };
  }

  async aplicar(dto: { clave: string; accion: AccionDiferenciaWeb; estado?: string }, actorId: string): Promise<{ resuelta: string; mensaje: string }> {
    const diferencia = leerClave(dto.clave);
    if (!diferencia) throw new BadRequestException('Diferencia desconocida: revisá la web de nuevo.');
    let estado: string | null;
    try {
      estado = validarAccion(diferencia, dto.accion, dto.estado);
    } catch (error) {
      if (error instanceof AccionDiferenciaInvalidaError) throw new BadRequestException(error.message);
      throw error;
    }

    let mensaje: string;
    if (dto.accion === 'ignorar') {
      await this.prisma.diferenciaWebIgnorada.upsert({ where: { clave: dto.clave }, create: { clave: dto.clave, createdBy: actorId }, update: {} });
      mensaje = 'Listo: no se vuelve a mostrar (salvo que la web cambie otra vez).';
    } else if (diferencia.tipo === 'nueva') {
      const m = (await this.webReciente()).get(`glassprop:${diferencia.feedId}`);
      if (!m) throw new ConflictException('La web ya no publica esa propiedad.');
      await this.importacion.importarDesdeWeb(m, actorId);
      mensaje = 'Propiedad importada con sus ofertas y fotos.';
    } else if (diferencia.tipo === 'precio') {
      mensaje = await this.tomarPrecioDeLaWeb(diferencia, actorId);
    } else if (dto.accion === 'archivar') {
      await this.propiedades.archivar(diferencia.propiedadId, true, actorId);
      mensaje = 'Propiedad archivada.';
    } else {
      const nota =
        diferencia.tipo === 'estado'
          ? 'Cambios en la web: sigue publicada en la página web.'
          : 'Cambios en la web: la página web dejó de publicarla.';
      await this.propiedades.cambiarEstado(diferencia.propiedadId, estado as EstadoPropiedad, nota, actorId);
      mensaje = `Estado cambiado a ${ETIQUETA_ESTADO[estado!] ?? estado}.`;
    }

    await this.quitarDeLaUltima(dto.clave);
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'web.diferencia_resuelta',
      entityType: 'RevisionWeb',
      entityId: 'propiedadId' in diferencia ? diferencia.propiedadId : actorId,
      after: { clave: dto.clave, accion: dto.accion, estado },
      occurredAt: new Date(),
    });
    return { resuelta: dto.clave, mensaje };
  }

  /**
   * Toma el precio de la web para esa operación. Misma moneda: se edita la
   * oferta vigente. Otra moneda: se cierra la vigente y se abre una nueva
   * con los mismos datos (la moneda de una oferta no se edita).
   */
  private async tomarPrecioDeLaWeb(
    d: { propiedadId: string; operacionCodigo: string; monedaCodigo: string; precio: number },
    actorId: string,
  ): Promise<string> {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: d.propiedadId }, select: { referenciaExterna: true } });
    if (!propiedad?.referenciaExterna) throw new NotFoundException('La propiedad ya no existe.');
    const ofertaWeb = (await this.webReciente()).get(propiedad.referenciaExterna)?.ofertas.find((o) => o.operacionCodigo === d.operacionCodigo);
    if (!ofertaWeb || ofertaWeb.precio !== d.precio || ofertaWeb.monedaCodigo !== d.monedaCodigo) {
      throw new ConflictException('El precio de la web cambió desde la revisión: revisá de nuevo.');
    }
    const local = await this.prisma.oferta.findFirst({
      where: { propiedadId: d.propiedadId, vigenteHasta: null, operacion: { codigo: d.operacionCodigo } },
      include: { moneda: true, estadoPublicacion: true, caracteristicas: { include: { caracteristica: true } } },
    });
    if (!local) throw new ConflictException('La propiedad ya no tiene una oferta vigente para esa operación.');

    if (local.moneda.codigo === d.monedaCodigo) {
      await this.ofertas.actualizar(local.id, { precio: d.precio }, actorId);
    } else {
      await this.ofertas.finalizarVigencia(local.id, actorId);
      await this.ofertas.crear(
        {
          propiedadId: d.propiedadId,
          operacionCodigo: d.operacionCodigo,
          precio: d.precio,
          monedaCodigo: d.monedaCodigo,
          estadoPublicacionCodigo: local.estadoPublicacion.codigo,
          vigenteDesde: new Date().toISOString().slice(0, 10),
          codigoReferencia: local.codigoReferencia ?? undefined,
          condicionesComerciales: local.condicionesComerciales ?? undefined,
          noNegociables: local.noNegociables ?? undefined,
          linkPublicacion: local.linkPublicacion ?? undefined,
          caracteristicasCodigos: local.caracteristicas.map((c) => c.caracteristica.codigo),
        },
        actorId,
      );
    }
    return `Precio actualizado a ${d.monedaCodigo} ${d.precio.toLocaleString('es-AR')}.`;
  }

  private async webReciente(): Promise<Map<string, PropiedadMapeada>> {
    if (this.lectura && Date.now() - this.lectura.en < VIGENCIA_LECTURA_MS) return this.lectura.web;
    const web = await this.importacion.leerWeb();
    this.lectura = { web, en: Date.now() };
    return web;
  }

  /** La diferencia resuelta deja de figurar en la última revisión (y en el aviso de la campana). */
  private async quitarDeLaUltima(clave: string): Promise<void> {
    const r = await this.prisma.revisionWeb.findFirst({ orderBy: { revisadaEn: 'desc' } });
    if (!r) return;
    const { diagnostico, pendientes } = quitarDiferencias(r.resultado as unknown as DiagnosticoFeed, new Set([clave]));
    if (pendientes === r.diferencias) return;
    await this.prisma.revisionWeb.update({
      where: { id: r.id },
      data: { diferencias: pendientes, resultado: diagnostico as unknown as Prisma.InputJsonValue },
    });
  }
}

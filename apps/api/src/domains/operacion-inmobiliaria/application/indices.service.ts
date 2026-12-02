import { BadRequestException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '@infrastructure/config/env.schema';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import type { SerieIndice } from '../domain/ajuste-alquiler';

export type CodigoIndice = 'ipc' | 'icl';

/** IPC nacional, nivel general, base dic-2016 (INDEC) en la API de series de datos.gob.ar. */
const URL_IPC = 'https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&limit=1000&format=json';
/** ICL (variable 40) en la API de estadísticas monetarias del BCRA, v4. */
const URL_ICL = 'https://api.bcra.gob.ar/estadisticas/v4.0/monetarias/40';
const ICL_DESDE = '2020-07-01';
const TIMEOUT_MS = 20_000;
/** No se vuelve a consultar las fuentes antes de esto (salvo "Actualizar ahora"). */
const CADA_MS = 12 * 3600_000;
const CHEQUEO_MS = 3600_000;

interface FilaIndice {
  fecha: string;
  valor: number;
}

export interface EstadoActualizacion {
  en: Date;
  ipc: { nuevos: number; error?: string };
  icl: { nuevos: number; error?: string };
}

/**
 * Valores de los índices para aumentos de alquiler (2026-12-02, pedido del
 * usuario, "opción a"): se traen solos de las fuentes oficiales (INDEC vía
 * datos.gob.ar y BCRA) una vez por día, al pedir la lista de aumentos si
 * hace rato que no se traen, o con "Actualizar ahora". Si una fuente no
 * responde se pueden cargar a mano.
 */
@Injectable()
export class IndicesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IndicesService.name);
  private readonly esTest: boolean;
  private timer?: NodeJS.Timeout;
  private ultima: EstadoActualizacion | null = null;
  private enCurso: Promise<EstadoActualizacion> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    config: ConfigService<EnvConfig, true>,
  ) {
    this.esTest = config.get('NODE_ENV', { infer: true }) === 'test';
  }

  onModuleInit(): void {
    if (this.esTest) return;
    this.timer = setInterval(() => void this.asegurarActualizados(), CHEQUEO_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Trae de las fuentes si pasaron más de 12 horas desde la última vez. Nunca tira error. */
  async asegurarActualizados(): Promise<void> {
    if (this.esTest) return;
    if (this.ultima && Date.now() - this.ultima.en.getTime() < CADA_MS) return;
    await this.actualizar().catch(() => undefined);
  }

  /** Consulta las dos fuentes y guarda lo nuevo (si hay un pedido en curso, espera ese). */
  actualizar(): Promise<EstadoActualizacion> {
    this.enCurso ??= this.consultarFuentes().finally(() => {
      this.enCurso = null;
    });
    return this.enCurso;
  }

  private async consultarFuentes(): Promise<EstadoActualizacion> {
    const [ipc, icl] = await Promise.all([
      this.traerYGuardar('ipc', () => this.leerIpc(), 'datos_gob_ar'),
      this.traerYGuardar('icl', () => this.leerIcl(), 'bcra'),
    ]);
    this.ultima = { en: new Date(), ipc, icl };
    if (ipc.error || icl.error) this.logger.warn(`Índices: IPC ${ipc.error ?? 'ok'} · ICL ${icl.error ?? 'ok'}`);
    else this.logger.log(`Índices actualizados: IPC +${ipc.nuevos}, ICL +${icl.nuevos}.`);
    return this.ultima;
  }

  private async traerYGuardar(indice: CodigoIndice, leer: () => Promise<FilaIndice[]>, fuente: string) {
    try {
      const filas = (await leer()).filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f.fecha) && Number.isFinite(f.valor) && f.valor > 0);
      if (!filas.length) return { nuevos: 0, error: 'la fuente no devolvió valores' };
      const { count } = await this.prisma.indiceValor.createMany({
        data: filas.map((f) => ({ indice, fecha: new Date(`${f.fecha}T00:00:00Z`), valor: f.valor, fuente })),
        skipDuplicates: true,
      });
      return { nuevos: count };
    } catch (error) {
      return { nuevos: 0, error: error instanceof Error ? error.message : String(error) };
    }
  }

  private async leerIpc(): Promise<FilaIndice[]> {
    const res = await fetch(URL_IPC, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`datos.gob.ar respondió ${res.status}`);
    const json = (await res.json()) as { data?: [string, number | null][] };
    return (json.data ?? []).filter((d) => d[1] != null).map(([fecha, valor]) => ({ fecha: `${fecha.slice(0, 7)}-01`, valor: Number(valor) }));
  }

  private async leerIcl(): Promise<FilaIndice[]> {
    const ultimo = await this.prisma.indiceValor.findFirst({ where: { indice: 'icl', fuente: 'bcra' }, orderBy: { fecha: 'desc' } });
    const desde = ultimo ? new Date(ultimo.fecha.getTime() - 10 * 86_400_000).toISOString().slice(0, 10) : ICL_DESDE;
    const hasta = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
    const filas: FilaIndice[] = [];
    for (let offset = 0; offset < 20_000; offset += 3000) {
      const res = await fetch(`${URL_ICL}?desde=${desde}&hasta=${hasta}&limit=3000&offset=${offset}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`BCRA respondió ${res.status}`);
      const json = (await res.json()) as {
        metadata?: { resultset?: { count?: number } };
        results?: ({ fecha?: string; valor?: number; detalle?: { fecha: string; valor: number }[] })[];
      };
      // v4: results[].detalle[]; versiones anteriores: results[] con fecha y valor.
      const pagina = (json.results ?? []).flatMap((r) => (r.detalle ? r.detalle : r.fecha ? [{ fecha: r.fecha, valor: r.valor! }] : []));
      filas.push(...pagina.map((p) => ({ fecha: p.fecha.slice(0, 10), valor: Number(p.valor) })));
      const total = json.metadata?.resultset?.count ?? 0;
      if (!pagina.length || offset + 3000 >= total) break;
    }
    return filas;
  }

  /** Carga manual (si una fuente no responde). Reemplaza el valor de esa fecha si ya había uno. */
  async cargarManual(dto: { indice: CodigoIndice; fecha: string; valor: number }, actorId: string) {
    const fecha = dto.indice === 'ipc' ? `${dto.fecha.slice(0, 7)}-01` : dto.fecha.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new BadRequestException('Fecha inválida.');
    const dia = new Date(`${fecha}T00:00:00Z`);
    const fila = await this.prisma.indiceValor.upsert({
      where: { indice_fecha: { indice: dto.indice, fecha: dia } },
      update: { valor: dto.valor, fuente: 'manual', createdBy: actorId },
      create: { indice: dto.indice, fecha: dia, valor: dto.valor, fuente: 'manual', createdBy: actorId },
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'indice.cargado_a_mano',
      entityType: 'IndiceValor',
      entityId: fila.id,
      after: { indice: dto.indice, fecha, valor: dto.valor },
      occurredAt: new Date(),
    });
    return fila;
  }

  /** Últimos valores de cada índice y el resultado de la última consulta a las fuentes. */
  async resumen() {
    const [ipc, icl] = await Promise.all([
      this.prisma.indiceValor.findMany({ where: { indice: 'ipc' }, orderBy: { fecha: 'desc' }, take: 13 }),
      this.prisma.indiceValor.findMany({ where: { indice: 'icl' }, orderBy: { fecha: 'desc' }, take: 40 }),
    ]);
    const hoy = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    // ICL: el BCRA publica por adelantado; "último" es el de hoy o el más cercano anterior.
    const iclHoy = icl.find((v) => v.fecha.toISOString().slice(0, 10) <= hoy) ?? icl[0] ?? null;
    const iclHastaHoy = icl.filter((v) => v.fecha.toISOString().slice(0, 10) <= hoy).slice(0, 10);
    return { ipc: { ultimo: ipc[0] ?? null, valores: ipc }, icl: { ultimo: iclHoy, valores: iclHastaHoy }, actualizacion: this.ultima };
  }

  /** Series para calcular aumentos: IPC completo e ICL desde `desde`. */
  async series(desde: string): Promise<{ ipc: SerieIndice; icl: SerieIndice }> {
    const [ipc, icl] = await Promise.all([
      this.prisma.indiceValor.findMany({ where: { indice: 'ipc' }, select: { fecha: true, valor: true } }),
      this.prisma.indiceValor.findMany({
        where: { indice: 'icl', fecha: { gte: new Date(`${desde}T00:00:00Z`) } },
        select: { fecha: true, valor: true },
      }),
    ]);
    const mapa = (filas: { fecha: Date; valor: unknown }[]) => new Map(filas.map((f) => [f.fecha.toISOString().slice(0, 10), Number(f.valor)]));
    return { ipc: mapa(ipc), icl: mapa(icl) };
  }
}

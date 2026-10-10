import { ConflictException, Inject, Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { AuditService } from '@infrastructure/audit/audit.service';
import {
  GLASSPROP_FEED_CLIENT,
  type FeedAtributo,
  type GlasspropFeedClient,
} from '@infrastructure/feed-glassprop/glassprop-feed.client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { CatalogosService } from '@domains/plataforma/application/catalogos.service';
import { CATALOGO_TIPOS } from '@domains/plataforma/domain/catalogo-tipos.const';
import { separarCaracteristicas } from '../domain/caracteristicas';
import { mapearPropiedadFeed, nombreFotoFeed, type PropiedadMapeada } from '../domain/feed-glassprop.mapeo';
import { MAX_IMAGENES_POR_PROPIEDAD, PropiedadImagenesService } from './propiedad-imagenes.service';
import { OfertasService } from './ofertas.service';

/** Lado mayor de las fotos importadas: el feed las publica a ~800 KB; así quedan en ~150–250 KB. */
const LADO_MAXIMO_FOTO = 1600;

export interface EstadoImportacionFeed {
  estado: 'inactiva' | 'en_curso' | 'terminada' | 'fallida';
  iniciadaEn: Date | null;
  terminadaEn: Date | null;
  total: number;
  procesadas: number;
  actual: string | null;
  creadas: number;
  vinculadas: number;
  existentes: number;
  fotosSubidas: number;
  errores: { feedId: number | null; titulo: string; mensaje: string }[];
}

const INICIAL: EstadoImportacionFeed = {
  estado: 'inactiva',
  iniciadaEn: null,
  terminadaEn: null,
  total: 0,
  procesadas: 0,
  actual: null,
  creadas: 0,
  vinculadas: 0,
  existentes: 0,
  fotosSubidas: 0,
  errores: [],
};

/**
 * Importación de las propiedades publicadas en el feed web (2026-10-01).
 * Corre en segundo plano en la API (una sola réplica) y se puede repetir sin
 * duplicar: cada Propiedad queda marcada con `referenciaExterna`
 * ("glassprop:<id>"); en una segunda corrida se completa lo que haya faltado
 * (ofertas o fotos) y se ignora lo ya importado. Las galerías armadas a mano
 * no se tocan.
 */
@Injectable()
export class ImportacionFeedService {
  private readonly logger = new Logger(ImportacionFeedService.name);
  private estado: EstadoImportacionFeed = { ...INICIAL };

  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogos: CatalogosService,
    private readonly audit: AuditService,
    private readonly ofertas: OfertasService,
    private readonly imagenes: PropiedadImagenesService,
    @Inject(GLASSPROP_FEED_CLIENT) private readonly feed: GlasspropFeedClient,
  ) {}

  obtenerEstado(): EstadoImportacionFeed {
    return this.estado;
  }

  /** Arranca la importación y responde enseguida; el progreso se consulta con `obtenerEstado`. */
  iniciar(actorId: string): EstadoImportacionFeed {
    if (this.estado.estado === 'en_curso') throw new ConflictException('Ya hay una importación en curso.');
    this.estado = { ...INICIAL, estado: 'en_curso', iniciadaEn: new Date(), errores: [] };
    void this.ejecutar(actorId);
    return this.estado;
  }

  /** Visible para los tests: corre la importación completa y espera a que termine. */
  async ejecutar(actorId: string): Promise<void> {
    if (this.estado.estado !== 'en_curso') this.estado = { ...INICIAL, estado: 'en_curso', iniciadaEn: new Date(), errores: [] };
    try {
      const [propiedades, atributos] = await Promise.all([this.feed.propiedadesPublicadas(), this.feed.atributos()]);
      const porId = new Map<number, FeedAtributo>(atributos.map((a) => [a.id, a]));
      this.estado.total = propiedades.length;

      for (const propiedadFeed of propiedades) {
        let mapeada: PropiedadMapeada | null = null;
        try {
          mapeada = mapearPropiedadFeed(propiedadFeed, porId, new Date());
          this.estado.actual = mapeada.titulo;
          await this.importarUna(mapeada, actorId);
        } catch (error) {
          this.estado.errores.push({
            feedId: propiedadFeed.id,
            titulo: mapeada?.titulo ?? `Propiedad ${propiedadFeed.id}`,
            mensaje: error instanceof Error ? error.message : String(error),
          });
          this.logger.warn(`Importación del feed: falló la propiedad ${propiedadFeed.id}: ${String(error)}`);
        }
        this.estado.procesadas++;
      }
      this.estado.estado = 'terminada';
    } catch (error) {
      this.estado.estado = 'fallida';
      this.estado.errores.push({ feedId: null, titulo: 'Feed', mensaje: error instanceof Error ? error.message : String(error) });
      this.logger.error(`Importación del feed fallida: ${String(error)}`);
    } finally {
      this.estado.actual = null;
      this.estado.terminadaEn = new Date();
      const { total, creadas, vinculadas, existentes, fotosSubidas, errores } = this.estado;
      this.audit.record({
        actorId,
        actorType: 'user',
        action: 'importacion_feed.ejecutada',
        entityType: 'ImportacionFeed',
        entityId: actorId,
        after: { total, creadas, vinculadas, existentes, fotosSubidas, errores: errores.length },
        occurredAt: new Date(),
      });
    }
  }

  private async importarUna(m: PropiedadMapeada, actorId: string): Promise<void> {
    let propiedad = await this.prisma.propiedad.findUnique({ where: { referenciaExterna: m.referenciaExterna } });

    if (propiedad) {
      this.estado.existentes++;
    } else {
      // Cargada a mano antes de existir el importador (oferta con código "FEED-<id>"): se vincula, no se duplica.
      const feedId = m.referenciaExterna.split(':')[1];
      const previa = await this.prisma.propiedad.findFirst({
        where: { referenciaExterna: null, deletedAt: null, ofertas: { some: { codigoReferencia: `FEED-${feedId}` } } },
      });
      if (previa) {
        propiedad = await this.prisma.propiedad.update({
          where: { id: previa.id },
          data: { referenciaExterna: m.referenciaExterna, latitud: previa.latitud ?? m.datos.latitud, longitud: previa.longitud ?? m.datos.longitud },
        });
        this.estado.vinculadas++;
      } else {
        const tipoPropiedadId = await this.catalogos.obtenerId(CATALOGO_TIPOS.TIPO_PROPIEDAD, m.tipoPropiedadCodigo);
        const expensasMonedaId = m.expensasMonedaCodigo
          ? await this.catalogos.obtenerId(CATALOGO_TIPOS.MONEDA, m.expensasMonedaCodigo)
          : null;
        const caracteristicaIds = await Promise.all(
          separarCaracteristicas(m.caracteristicasCodigos).fisicas.map((c) =>
            this.catalogos.obtenerId(CATALOGO_TIPOS.CARACTERISTICA_PROPIEDAD, c),
          ),
        );
        propiedad = await this.prisma.propiedad.create({
          data: {
            ...m.datos,
            tipoPropiedadId,
            expensasMonedaId,
            referenciaExterna: m.referenciaExterna,
            caracteristicas: { create: caracteristicaIds.map((caracteristicaId) => ({ caracteristicaId, createdBy: actorId })) },
          },
        });
        this.audit.record({
          actorId,
          actorType: 'user',
          action: 'propiedad.creada',
          entityType: 'Propiedad',
          entityId: propiedad.id,
          after: { origen: 'feed', referenciaExterna: m.referenciaExterna },
          occurredAt: new Date(),
        });
        this.estado.creadas++;
      }
    }

    // Ofertas: solo si la propiedad todavía no tiene ninguna (no se pisan precios editados en Bancora).
    const cantidadOfertas = await this.prisma.oferta.count({ where: { propiedadId: propiedad.id } });
    if (cantidadOfertas === 0) {
      for (const oferta of m.ofertas) {
        await this.ofertas.crear(
          {
            propiedadId: propiedad.id,
            operacionCodigo: oferta.operacionCodigo,
            precio: oferta.precio,
            monedaCodigo: oferta.monedaCodigo,
            estadoPublicacionCodigo: 'publicada',
            vigenteDesde: oferta.vigenteDesde.toISOString().slice(0, 10),
            codigoReferencia: oferta.codigoReferencia,
            condicionesComerciales: oferta.condicionesComerciales,
            linkPublicacion: oferta.linkPublicacion,
            caracteristicasCodigos: separarCaracteristicas(m.caracteristicasCodigos).comerciales,
          },
          actorId,
        );
      }
    }

    await this.importarFotos(propiedad.id, m, actorId);
  }

  private async importarFotos(propiedadId: string, m: PropiedadMapeada, actorId: string): Promise<void> {
    const actuales = await this.prisma.propiedadImagen.findMany({ where: { propiedadId }, select: { nombreOriginal: true } });
    // Una galería con fotos subidas a mano no se completa con las del feed.
    if (actuales.some((f) => !f.nombreOriginal.startsWith('glassprop-'))) return;

    const yaImportadas = new Set(actuales.map((f) => f.nombreOriginal));
    const lugar = MAX_IMAGENES_POR_PROPIEDAD - actuales.length;
    const pendientes = m.fotos.filter((f) => !yaImportadas.has(nombreFotoFeed(f))).slice(0, Math.max(0, lugar));

    for (const foto of pendientes) {
      const original = await this.feed.descargarFoto(foto.path);
      const { data, info } = await sharp(original)
        .rotate()
        .resize({ width: LADO_MAXIMO_FOTO, height: LADO_MAXIMO_FOTO, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
      await this.imagenes.subir(
        propiedadId,
        { originalname: nombreFotoFeed(foto), mimetype: 'image/webp', size: data.length, buffer: data },
        { ancho: info.width, alto: info.height },
        actorId,
      );
      this.estado.fotosSubidas++;
    }
  }
}

import { randomUUID } from 'node:crypto';
import { buffer } from 'node:stream/consumers';
import sharp from 'sharp';
import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { STORAGE_SERVICE, type StorageService } from '@infrastructure/storage/storage.service.interface';

/** Tope por archivo. El navegador ya achica las fotos antes de subirlas (~0,3–1 MB). */
export const MAX_BYTES_IMAGEN = 5 * 1024 * 1024;
/**
 * Ancho de la miniatura del listado de Propiedades (2026-10-28): la portada se
 * ve a 180 px; el doble para pantallas de alta densidad, con algo de margen.
 */
export const ANCHO_MINIATURA = 480;
/** Miniaturas ya generadas en memoria (~25–40 KB cada una): evita recalcularlas en cada visita al listado. */
const MAX_MINIATURAS_EN_MEMORIA = 300;

/** Tope de fotos por Propiedad — protege el almacenamiento gratuito (1 GB). */
export const MAX_IMAGENES_POR_PROPIEDAD = 40;

/** Tipos aceptados y su "firma" (primeros bytes): no se confía en el nombre ni en el Content-Type declarado. */
const FORMATOS: Record<string, { extension: string; firma: (b: Buffer) => boolean }> = {
  'image/jpeg': { extension: 'jpg', firma: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { extension: 'png', firma: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/webp': {
    extension: 'webp',
    firma: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
};

export interface ArchivoSubido {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/**
 * Galería de fotos de una Propiedad (2026-10-01). Los archivos viven en el
 * almacenamiento S3 (`StorageService`); acá se valida, se registra el orden
 * y se sirven solo a usuarios con sesión (no hay links públicos).
 */
@Injectable()
export class PropiedadImagenesService {
  private readonly logger = new Logger(PropiedadImagenesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  async listar(propiedadId: string) {
    await this.exigirPropiedad(propiedadId);
    const imagenes = await this.prisma.propiedadImagen.findMany({ where: { propiedadId }, orderBy: { orden: 'asc' } });
    return imagenes.map((img) => this.aRespuesta(img));
  }

  async subir(propiedadId: string, archivo: ArchivoSubido | undefined, medidas: { ancho?: number; alto?: number }, actorId: string) {
    await this.exigirPropiedad(propiedadId);
    if (!archivo) throw new BadRequestException('Falta el archivo (campo "archivo").');
    const formato = FORMATOS[archivo.mimetype];
    if (!formato || !formato.firma(archivo.buffer)) {
      throw new BadRequestException('Solo se aceptan fotos JPG, PNG o WebP.');
    }
    if (archivo.size > MAX_BYTES_IMAGEN) throw new BadRequestException('La foto supera los 5 MB.');

    const cantidad = await this.prisma.propiedadImagen.count({ where: { propiedadId } });
    if (cantidad >= MAX_IMAGENES_POR_PROPIEDAD) {
      throw new BadRequestException(`Una propiedad puede tener hasta ${MAX_IMAGENES_POR_PROPIEDAD} fotos.`);
    }

    const storageKey = `propiedades/${propiedadId}/${randomUUID()}.${formato.extension}`;
    await this.storage.upload({ key: storageKey, body: archivo.buffer, contentType: archivo.mimetype });

    try {
      const ultima = await this.prisma.propiedadImagen.findFirst({ where: { propiedadId }, orderBy: { orden: 'desc' } });
      const imagen = await this.prisma.propiedadImagen.create({
        data: {
          propiedadId,
          storageKey,
          nombreOriginal: archivo.originalname.slice(0, 200) || `foto.${formato.extension}`,
          mimeType: archivo.mimetype,
          tamanoBytes: archivo.size,
          ancho: medidas.ancho,
          alto: medidas.alto,
          orden: (ultima?.orden ?? -1) + 1,
          createdBy: actorId,
        },
      });
      this.audit.record({
        actorId,
        actorType: 'user',
        action: 'propiedad_imagen.creada',
        entityType: 'PropiedadImagen',
        entityId: imagen.id,
        after: { propiedadId, nombreOriginal: imagen.nombreOriginal, tamanoBytes: imagen.tamanoBytes },
        occurredAt: new Date(),
      });
      return this.aRespuesta(imagen);
    } catch (error) {
      // No dejar archivos huérfanos en el almacenamiento si falla el registro.
      await this.storage.delete(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async archivo(propiedadId: string, imagenId: string) {
    const imagen = await this.obtener(propiedadId, imagenId);
    const descarga = await this.storage.download(imagen.storageKey);
    return { ...descarga, contentType: imagen.mimeType };
  }

  private readonly miniaturas = new Map<string, Buffer>();

  /**
   * Versión chica de una foto para el listado (2026-10-28): JPEG de
   * `ANCHO_MINIATURA` px de ancho. Las fotos completas pesan 150–800 KB; con 47
   * propiedades el listado bajaba varios MB para mostrarlas a 180 px.
   */
  async miniatura(propiedadId: string, imagenId: string): Promise<Buffer | null> {
    const guardada = this.miniaturas.get(imagenId);
    if (guardada) return guardada;
    const { body } = await this.archivo(propiedadId, imagenId);
    let chica: Buffer;
    try {
      chica = await sharp(await buffer(body))
        .rotate()
        .resize({ width: ANCHO_MINIATURA, withoutEnlargement: true })
        .jpeg({ quality: 78, mozjpeg: true })
        .toBuffer();
    } catch (error) {
      // Una foto que no se puede procesar se sigue viendo: el controlador sirve la original.
      this.logger.warn(`No se pudo achicar la foto ${imagenId}: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
    // Cada foto tiene id propio y no se reescribe: la miniatura nunca queda vieja. Se descarta la más antigua.
    if (this.miniaturas.size >= MAX_MINIATURAS_EN_MEMORIA) this.miniaturas.delete(this.miniaturas.keys().next().value!);
    this.miniaturas.set(imagenId, chica);
    return chica;
  }

  /** Recibe el orden completo (todas las fotos de la Propiedad); la primera queda como portada. */
  async reordenar(propiedadId: string, ids: string[], actorId: string) {
    await this.exigirPropiedad(propiedadId);
    const actuales = await this.prisma.propiedadImagen.findMany({ where: { propiedadId }, select: { id: true } });
    const mismasFotos = ids.length === actuales.length && actuales.every((a) => ids.includes(a.id));
    if (!mismasFotos) throw new BadRequestException('El orden tiene que incluir exactamente todas las fotos de la propiedad.');

    await this.prisma.$transaction(ids.map((id, orden) => this.prisma.propiedadImagen.update({ where: { id }, data: { orden } })));
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad_imagen.reordenada',
      entityType: 'Propiedad',
      entityId: propiedadId,
      after: { orden: ids },
      occurredAt: new Date(),
    });
    return this.listar(propiedadId);
  }

  async eliminar(propiedadId: string, imagenId: string, actorId: string) {
    const imagen = await this.obtener(propiedadId, imagenId);
    await this.prisma.propiedadImagen.delete({ where: { id: imagen.id } });
    await this.storage.delete(imagen.storageKey).catch((error: unknown) => {
      // La fila ya no existe: el archivo queda huérfano pero inaccesible. Se registra para limpiarlo.
      this.logger.warn(`No se pudo borrar ${imagen.storageKey} del almacenamiento.`, error);
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad_imagen.eliminada',
      entityType: 'PropiedadImagen',
      entityId: imagen.id,
      before: { propiedadId, nombreOriginal: imagen.nombreOriginal },
      occurredAt: new Date(),
    });
  }

  private async obtener(propiedadId: string, imagenId: string) {
    const imagen = await this.prisma.propiedadImagen.findUnique({ where: { id: imagenId } });
    if (!imagen || imagen.propiedadId !== propiedadId) throw new NotFoundException('La foto no existe.');
    return imagen;
  }

  private async exigirPropiedad(propiedadId: string) {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: propiedadId }, select: { deletedAt: true } });
    if (!propiedad || propiedad.deletedAt) throw new NotFoundException(`Propiedad ${propiedadId} no existe.`);
  }

  private aRespuesta(img: {
    id: string;
    propiedadId: string;
    nombreOriginal: string;
    mimeType: string;
    tamanoBytes: number;
    ancho: number | null;
    alto: number | null;
    orden: number;
    createdAt: Date;
  }) {
    return {
      id: img.id,
      nombreOriginal: img.nombreOriginal,
      mimeType: img.mimeType,
      tamanoBytes: img.tamanoBytes,
      ancho: img.ancho,
      alto: img.alto,
      orden: img.orden,
      createdAt: img.createdAt,
      /** Ruta relativa a la base de la API — el navegador la antepone con `API_URL`. */
      archivoPath: `/propiedades/${img.propiedadId}/imagenes/${img.id}/archivo`,
    };
  }
}

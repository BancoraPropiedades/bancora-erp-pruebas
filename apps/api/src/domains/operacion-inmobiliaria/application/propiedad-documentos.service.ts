import { randomUUID } from 'node:crypto';
import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { CategoriaDocumentoPropiedad } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { STORAGE_SERVICE, type StorageService } from '@infrastructure/storage/storage.service.interface';
import type { ArchivoSubido } from './propiedad-imagenes.service';

/**
 * Tope por archivo: escrituras y planos escaneados pesan. Medido el
 * 2026-10-10: el proxy de Vercel deja pasar al menos 20 MB hacia la API.
 */
export const MAX_BYTES_DOCUMENTO = 15 * 1024 * 1024;
/** Protege el almacenamiento gratuito (1 GB compartido con las fotos). */
export const MAX_DOCUMENTOS_POR_PROPIEDAD = 60;

const ZIP = (b: Buffer) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

/** Tipos aceptados y su "firma" (primeros bytes): no se confía en el nombre ni en el Content-Type declarado. */
const FORMATOS: Record<string, { extension: string; firma: (b: Buffer) => boolean }> = {
  'application/pdf': { extension: 'pdf', firma: (b) => b.subarray(0, 5).toString('ascii') === '%PDF-' },
  'image/jpeg': { extension: 'jpg', firma: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { extension: 'png', firma: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/webp': {
    extension: 'webp',
    firma: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
  // Word y Excel modernos son archivos ZIP.
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { extension: 'docx', firma: ZIP },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { extension: 'xlsx', firma: ZIP },
};

const SELECT_DOCUMENTO = {
  id: true,
  categoria: true,
  descripcion: true,
  nombreOriginal: true,
  mimeType: true,
  tamanoBytes: true,
  createdAt: true,
  subidoPor: { select: { id: true, nombreCompleto: true } },
} as const;

/**
 * Documentos de una Propiedad (2026-10-10): mismo esquema que la galería de
 * fotos — archivo en el almacenamiento S3 privado, registro en la base y
 * descarga solo con sesión. Cualquier usuario sube; solo el administrador
 * borra (lo controla el controller).
 */
@Injectable()
export class PropiedadDocumentosService {
  private readonly logger = new Logger(PropiedadDocumentosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
  ) {}

  async listar(propiedadId: string) {
    await this.exigirPropiedad(propiedadId);
    return this.prisma.propiedadDocumento.findMany({
      where: { propiedadId },
      select: SELECT_DOCUMENTO,
      orderBy: { createdAt: 'desc' },
    });
  }

  async subir(
    propiedadId: string,
    archivo: ArchivoSubido | undefined,
    datos: { categoria?: CategoriaDocumentoPropiedad; descripcion?: string },
    actorId: string,
  ) {
    await this.exigirPropiedad(propiedadId);
    if (!archivo) throw new BadRequestException('Falta el archivo (campo "archivo").');
    const formato = FORMATOS[archivo.mimetype];
    if (!formato || !formato.firma(archivo.buffer)) {
      throw new BadRequestException('Formatos aceptados: PDF, JPG, PNG, WebP, Word (.docx) y Excel (.xlsx).');
    }
    if (archivo.size > MAX_BYTES_DOCUMENTO) throw new BadRequestException('El archivo supera los 15 MB.');
    const cantidad = await this.prisma.propiedadDocumento.count({ where: { propiedadId } });
    if (cantidad >= MAX_DOCUMENTOS_POR_PROPIEDAD) {
      throw new BadRequestException(`Una propiedad puede tener hasta ${MAX_DOCUMENTOS_POR_PROPIEDAD} documentos.`);
    }

    const storageKey = `propiedades/${propiedadId}/documentos/${randomUUID()}.${formato.extension}`;
    await this.storage.upload({ key: storageKey, body: archivo.buffer, contentType: archivo.mimetype });
    try {
      const documento = await this.prisma.propiedadDocumento.create({
        data: {
          propiedadId,
          categoria: datos.categoria,
          descripcion: datos.descripcion?.trim() || null,
          nombreOriginal: archivo.originalname.slice(0, 200) || `documento.${formato.extension}`,
          storageKey,
          mimeType: archivo.mimetype,
          tamanoBytes: archivo.size,
          subidoPorId: actorId,
        },
        select: SELECT_DOCUMENTO,
      });
      this.audit.record({
        actorId,
        actorType: 'user',
        action: 'propiedad_documento.subido',
        entityType: 'PropiedadDocumento',
        entityId: documento.id,
        after: { propiedadId, nombreOriginal: documento.nombreOriginal, categoria: documento.categoria },
        occurredAt: new Date(),
      });
      return documento;
    } catch (error) {
      // No dejar archivos huérfanos en el almacenamiento si falla el registro.
      await this.storage.delete(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async archivo(propiedadId: string, documentoId: string) {
    const documento = await this.obtener(propiedadId, documentoId);
    const descarga = await this.storage.download(documento.storageKey);
    return { ...descarga, contentType: documento.mimeType, nombre: documento.nombreOriginal };
  }

  async eliminar(propiedadId: string, documentoId: string, actorId: string) {
    const documento = await this.obtener(propiedadId, documentoId);
    await this.prisma.propiedadDocumento.delete({ where: { id: documento.id } });
    await this.storage.delete(documento.storageKey).catch((error: unknown) => {
      // La fila ya no existe: el archivo queda huérfano pero inaccesible. Se registra para limpiarlo.
      this.logger.warn(`No se pudo borrar ${documento.storageKey} del almacenamiento.`, error);
    });
    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'propiedad_documento.eliminado',
      entityType: 'PropiedadDocumento',
      entityId: documento.id,
      before: { propiedadId, nombreOriginal: documento.nombreOriginal, categoria: documento.categoria },
      occurredAt: new Date(),
    });
  }

  private async obtener(propiedadId: string, documentoId: string) {
    const documento = await this.prisma.propiedadDocumento.findUnique({ where: { id: documentoId } });
    if (!documento || documento.propiedadId !== propiedadId) throw new NotFoundException('El documento no existe.');
    return documento;
  }

  private async exigirPropiedad(propiedadId: string) {
    const propiedad = await this.prisma.propiedad.findUnique({ where: { id: propiedadId }, select: { deletedAt: true } });
    if (!propiedad || propiedad.deletedAt) throw new NotFoundException(`Propiedad ${propiedadId} no existe.`);
  }
}

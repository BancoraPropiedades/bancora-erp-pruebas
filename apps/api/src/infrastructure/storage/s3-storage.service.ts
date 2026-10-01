import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Readable } from 'node:stream';
import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../config/env.schema';
import type { StorageService, StoredObject } from './storage.service.interface';

/**
 * Implementación concreta de `StorageService` sobre un endpoint
 * compatible con S3 (MinIO en desarrollo; cualquier proveedor
 * S3-compatible en producción — docs/01_SYSTEM_ARCHITECTURE.md §12.2).
 */
@Injectable()
export class S3StorageService implements StorageService {
  private readonly logger = new Logger(S3StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;
  /** Host:puerto del endpoint (no es secreto) — se incluye en los errores para diagnosticar la configuración. */
  private readonly destino: string;

  constructor(config: ConfigService<EnvConfig, true>) {
    const endpoint = config.get('STORAGE_ENDPOINT', { infer: true });
    const port = config.get('STORAGE_PORT', { infer: true });
    const useSSL = config.get('STORAGE_USE_SSL', { infer: true });

    this.bucket = config.get('STORAGE_BUCKET', { infer: true });
    const endpointUrl = config.get('STORAGE_URL', { infer: true }) ?? `${useSSL ? 'https' : 'http'}://${endpoint}:${port}`;
    this.destino = new URL(endpointUrl).host;
    this.client = new S3Client({
      endpoint: endpointUrl,
      region: config.get('STORAGE_REGION', { infer: true }),
      forcePathStyle: true, // requerido por MinIO y por Supabase Storage
      credentials: {
        accessKeyId: config.get('STORAGE_ACCESS_KEY', { infer: true }),
        secretAccessKey: config.get('STORAGE_SECRET_KEY', { infer: true }),
      },
    });
  }

  async upload(params: {
    key: string;
    body: Buffer | Uint8Array;
    contentType: string;
  }): Promise<StoredObject> {
    await this.client
      .send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: params.key,
          Body: params.body,
          ContentType: params.contentType,
        }),
      )
      .catch((error: unknown) => this.falla('subir', params.key, error));

    return {
      key: params.key,
      bucket: this.bucket,
      sizeBytes: params.body.byteLength,
      contentType: params.contentType,
    };
  }

  async getSignedDownloadUrl(key: string, expiresInSeconds = 900): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }

  async download(key: string): Promise<{ body: Readable; contentType?: string; sizeBytes?: number }> {
    try {
      const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      return { body: res.Body as Readable, contentType: res.ContentType, sizeBytes: res.ContentLength };
    } catch (error) {
      if ((error as { name?: string }).name === 'NoSuchKey') throw new NotFoundException('El archivo no existe en el almacenamiento.');
      return this.falla('leer', key, error);
    }
  }

  async delete(key: string): Promise<void> {
    await this.client
      .send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
      .catch((error: unknown) => this.falla('borrar', key, error));
  }

  /**
   * Un fallo del proveedor (credenciales, región, bucket, red) no es culpa del
   * pedido: se registra con el detalle y se responde 503 con el código del
   * proveedor, en vez de un 500 mudo. Nunca incluye claves.
   */
  private falla(operacion: string, key: string, error: unknown): never {
    type ErrorProveedor = { name?: string; code?: string; message?: string; $metadata?: { httpStatusCode?: number }; errors?: ErrorProveedor[] };
    const e = error as ErrorProveedor;
    // Node junta en un AggregateError los intentos de conexión fallidos (IPv6 e IPv4):
    // el código útil (ej. ECONNREFUSED) está en los errores internos.
    const interno = e.name === 'AggregateError' ? e.errors?.[0] : undefined;
    const codigo = interno?.code ?? (e.name && e.name !== 'Error' ? e.name : (e.code ?? 'desconocido'));
    this.logger.error(
      `Almacenamiento: no se pudo ${operacion} "${key}" en el bucket "${this.bucket}" de ${this.destino} — ${codigo} (HTTP ${e.$metadata?.httpStatusCode ?? '-'}): ${interno?.message ?? e.message ?? ''}`,
    );
    throw new ServiceUnavailableException(
      `No se pudo ${operacion} el archivo en el almacenamiento (código: ${codigo}, destino: ${this.destino}). Revisá la configuración de Storage.`,
    );
  }
}

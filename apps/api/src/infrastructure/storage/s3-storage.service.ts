import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Readable } from 'node:stream';
import { Injectable, NotFoundException } from '@nestjs/common';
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
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: ConfigService<EnvConfig, true>) {
    const endpoint = config.get('STORAGE_ENDPOINT', { infer: true });
    const port = config.get('STORAGE_PORT', { infer: true });
    const useSSL = config.get('STORAGE_USE_SSL', { infer: true });

    this.bucket = config.get('STORAGE_BUCKET', { infer: true });
    this.client = new S3Client({
      endpoint: config.get('STORAGE_URL', { infer: true }) ?? `${useSSL ? 'https' : 'http'}://${endpoint}:${port}`,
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
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
      }),
    );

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
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

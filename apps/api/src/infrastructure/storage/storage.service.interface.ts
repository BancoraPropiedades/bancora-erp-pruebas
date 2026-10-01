import type { Readable } from 'node:stream';

/** Resultado de subir un objeto al almacenamiento. */
export interface StoredObject {
  key: string;
  bucket: string;
  sizeBytes: number;
  contentType: string;
}

/**
 * Contrato de almacenamiento de Archivos (docs/01_SYSTEM_ARCHITECTURE.md
 * §12): el módulo Documentos (a implementar junto con el dominio
 * Productividad) dependerá de esta interfaz, nunca de un SDK de
 * almacenamiento concreto. Hoy la única implementación es MinIO/S3; el
 * día de mañana puede cambiar sin tocar ningún caso de uso de negocio.
 */
export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');

export interface StorageService {
  upload(params: {
    key: string;
    body: Buffer | Uint8Array;
    contentType: string;
  }): Promise<StoredObject>;

  getSignedDownloadUrl(key: string, expiresInSeconds?: number): Promise<string>;

  /** Lee un objeto como stream (para servirlo a través de la API, con sesión). */
  download(key: string): Promise<{ body: Readable; contentType?: string; sizeBytes?: number }>;

  delete(key: string): Promise<void>;
}

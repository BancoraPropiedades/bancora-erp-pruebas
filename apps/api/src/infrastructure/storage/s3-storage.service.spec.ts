import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { S3StorageService } from './s3-storage.service';

const CONFIG: Record<string, unknown> = {
  STORAGE_ENDPOINT: 'localhost',
  STORAGE_PORT: 9000,
  STORAGE_USE_SSL: false,
  STORAGE_BUCKET: 'bancora-prueba',
  STORAGE_REGION: 'us-east-1',
  STORAGE_ACCESS_KEY: 'access',
  STORAGE_SECRET_KEY: 'secret',
};

/** Servicio con el cliente S3 reemplazado: cada `send` falla con el error dado. */
function servicioQueFallaCon(error: Error) {
  const servicio = new S3StorageService({ get: (k: string) => CONFIG[k] } as unknown as ConfigService<never, true>);
  (servicio as unknown as { client: { send: () => Promise<never> } }).client = { send: () => Promise.reject(error) };
  return servicio;
}

describe('S3StorageService — errores del proveedor', () => {
  it('un fallo al subir responde 503 con el código del proveedor (no un 500 mudo)', async () => {
    const servicio = servicioQueFallaCon(Object.assign(new Error('The specified bucket does not exist'), { name: 'NoSuchBucket', $metadata: { httpStatusCode: 404 } }));
    const subida = servicio.upload({ key: 'a.jpg', body: Buffer.from('x'), contentType: 'image/jpeg' });
    await expect(subida).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(subida).rejects.toThrow(/NoSuchBucket/);
  });

  it('un error de red sin nombre propio usa su code (ej. ECONNREFUSED)', async () => {
    const servicio = servicioQueFallaCon(Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }));
    await expect(servicio.delete('a.jpg')).rejects.toThrow(/ECONNREFUSED/);
  });

  it('un archivo inexistente al leer sigue siendo 404', async () => {
    const servicio = servicioQueFallaCon(Object.assign(new Error('no existe'), { name: 'NoSuchKey' }));
    await expect(servicio.download('no-existe.jpg')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('un AggregateError (conexión imposible) informa el código interno y el destino', async () => {
    const interno = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:9000'), { code: 'ECONNREFUSED' });
    const servicio = servicioQueFallaCon(new AggregateError([interno], ''));
    await expect(servicio.upload({ key: 'a.jpg', body: Buffer.from('x'), contentType: 'image/jpeg' })).rejects.toThrow(
      /código: ECONNREFUSED, destino: localhost:9000/,
    );
  });
});

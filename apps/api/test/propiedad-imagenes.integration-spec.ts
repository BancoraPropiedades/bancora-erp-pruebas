import { Readable } from 'node:stream';
import sharp from 'sharp';
import type { INestApplication } from '@nestjs/common';
import { OperacionInmobiliariaModule } from '@domains/operacion-inmobiliaria/operacion-inmobiliaria.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { STORAGE_SERVICE, type StorageService } from '@infrastructure/storage/storage.service.interface';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/** Almacenamiento en memoria: el test nunca toca MinIO ni Supabase. */
class AlmacenamientoEnMemoria implements StorageService {
  readonly objetos = new Map<string, { body: Buffer; contentType: string }>();

  upload(params: { key: string; body: Buffer | Uint8Array; contentType: string }) {
    this.objetos.set(params.key, { body: Buffer.from(params.body), contentType: params.contentType });
    return Promise.resolve({ key: params.key, bucket: 'memoria', sizeBytes: params.body.byteLength, contentType: params.contentType });
  }
  getSignedDownloadUrl(key: string) {
    return Promise.resolve(`memoria://${key}`);
  }
  download(key: string) {
    const objeto = this.objetos.get(key);
    if (!objeto) throw new Error(`No existe ${key}`);
    return Promise.resolve({ body: Readable.from(objeto.body), contentType: objeto.contentType, sizeBytes: objeto.body.length });
  }
  delete(key: string) {
    this.objetos.delete(key);
    return Promise.resolve();
  }
}

/** Bytes mínimos con la firma real de cada formato (la API valida la firma, no el nombre). */
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 2)]);

/**
 * Galería de fotos de Propiedad (2026-10-01) por HTTP real contra Postgres
 * real, con el almacenamiento reemplazado por un doble en memoria.
 */
describe('Operación Inmobiliaria — fotos de Propiedad (integración HTTP real)', () => {
  const RUN = `TEST-IMG-${Date.now()}`;
  const almacenamiento = new AlmacenamientoEnMemoria();

  let app: INestApplication;
  let prisma: PrismaService;
  let agente: Navegador;
  let propiedadId: string;
  let otraPropiedadId: string;
  const ids: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([OperacionInmobiliariaModule], [{ provide: STORAGE_SERVICE, useValue: almacenamiento }]));
    const { agente: usuario } = await usuariosSeed(prisma);
    agente = await sesion(app, usuario.email);
    for (const calle of ['Galería', 'Otra']) {
      const res = await agente
        .post('/api/propiedades')
        .send({ tipoPropiedadCodigo: 'casa', direccionCalle: `${RUN} ${calle}`, direccionAltura: '1' });
      if (calle === 'Galería') propiedadId = res.body.id;
      else otraPropiedadId = res.body.id;
    }
  }, 30_000);

  afterAll(async () => {
    const propiedades = await prisma.propiedad.findMany({ where: { direccionCalle: { startsWith: RUN } }, select: { id: true } });
    const idsPropiedades = propiedades.map((p) => p.id);
    await prisma.propiedadImagen.deleteMany({ where: { propiedadId: { in: idsPropiedades } } });
    await prisma.propiedad.deleteMany({ where: { id: { in: idsPropiedades } } });
    await prisma.$disconnect();
    await app.close();
  });

  const subir = (cuerpo: Buffer, nombre: string, tipo: string) =>
    agente
      .post(`/api/propiedades/${propiedadId}/imagenes`)
      .field('ancho', '1600')
      .field('alto', '1200')
      .attach('archivo', cuerpo, { filename: nombre, contentType: tipo });

  it('sin sesión no se puede subir ni ver fotos', async () => {
    expect((await anonimo(app).get(`/api/propiedades/${propiedadId}/imagenes`)).status).toBe(401);
    const res = await anonimo(app)
      .post(`/api/propiedades/${propiedadId}/imagenes`)
      .attach('archivo', JPEG, { filename: 'a.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(401);
  });

  it('sube un JPG y un PNG; guarda medidas y orden de llegada', async () => {
    const jpg = await subir(JPEG, 'frente.jpg', 'image/jpeg');
    expect(jpg.status).toBe(201);
    expect(jpg.body).toMatchObject({ nombreOriginal: 'frente.jpg', ancho: 1600, alto: 1200, orden: 0 });
    const png = await subir(PNG, 'plano.png', 'image/png');
    expect(png.status).toBe(201);
    expect(png.body.orden).toBe(1);
    ids.push(jpg.body.id, png.body.id);
    expect(almacenamiento.objetos.size).toBeGreaterThanOrEqual(2);
  });

  it('rechaza un archivo que no es una foto aunque diga image/jpeg (400)', async () => {
    const res = await subir(Buffer.from('esto no es una imagen'), 'truco.jpg', 'image/jpeg');
    expect(res.status).toBe(400);
  });

  it('sirve el archivo con su tipo y caché privada', async () => {
    const res = await agente.get(`/api/propiedades/${propiedadId}/imagenes/${ids[0]}/archivo`).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/jpeg');
    expect(res.headers['cache-control']).toContain('private');
    expect(Buffer.compare(res.body as Buffer, JPEG)).toBe(0);
  });

  it('sirve una miniatura de 480 px de ancho, y la original si la foto no se puede achicar', async () => {
    const foto = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#7a9a6b' } }).jpeg().toBuffer();
    const subida = await subir(foto, 'grande.jpg', 'image/jpeg');
    expect(subida.status).toBe(201);
    const miniatura = await agente.get(`/api/propiedades/${propiedadId}/imagenes/${subida.body.id}/archivo?tamano=miniatura`).buffer(true);
    expect(miniatura.status).toBe(200);
    expect(miniatura.headers['content-type']).toBe('image/jpeg');
    expect(miniatura.headers['cache-control']).toContain('private');
    expect(await sharp(miniatura.body as Buffer).metadata()).toMatchObject({ width: 480, height: 360 });
    // Los bytes de prueba de ids[0] no son una foto decodificable: vuelve la original.
    const original = await agente.get(`/api/propiedades/${propiedadId}/imagenes/${ids[0]}/archivo?tamano=miniatura`).buffer(true);
    expect(original.status).toBe(200);
    expect(Buffer.compare(original.body as Buffer, JPEG)).toBe(0);
    // Los tests siguientes trabajan con las dos fotos de arriba.
    expect((await agente.delete(`/api/propiedades/${propiedadId}/imagenes/${subida.body.id}`)).status).toBe(204);
  });

  it('una foto de otra propiedad no se puede leer con este id (404)', async () => {
    const res = await agente.get(`/api/propiedades/${otraPropiedadId}/imagenes/${ids[0]}/archivo`);
    expect(res.status).toBe(404);
  });

  it('reordenar cambia la portada (la primera) y se refleja en la ficha', async () => {
    const res = await agente.patch(`/api/propiedades/${propiedadId}/imagenes/orden`).send({ ids: [ids[1], ids[0]] });
    expect(res.status).toBe(200);
    expect(res.body.map((i: { id: string }) => i.id)).toEqual([ids[1], ids[0]]);
    const ficha = await agente.get(`/api/propiedades/${propiedadId}`);
    expect(ficha.body.imagenes).toEqual([{ id: ids[1] }]);
  });

  it('un orden que no incluye todas las fotos se rechaza (400)', async () => {
    const res = await agente.patch(`/api/propiedades/${propiedadId}/imagenes/orden`).send({ ids: [ids[0]] });
    expect(res.status).toBe(400);
  });

  it('eliminar borra la fila y el archivo', async () => {
    const antes = almacenamiento.objetos.size;
    const res = await agente.delete(`/api/propiedades/${propiedadId}/imagenes/${ids[1]}`);
    expect(res.status).toBe(204);
    expect(almacenamiento.objetos.size).toBe(antes - 1);
    const lista = await agente.get(`/api/propiedades/${propiedadId}/imagenes`);
    expect(lista.body.map((i: { id: string }) => i.id)).toEqual([ids[0]]);
  });
});

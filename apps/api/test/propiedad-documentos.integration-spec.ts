import { Readable } from 'node:stream';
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

const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(64, 1)]);

/**
 * Documentos de Propiedad (2026-10-10) por HTTP real contra Postgres real,
 * con el almacenamiento reemplazado por un doble en memoria.
 */
describe('Operación Inmobiliaria — documentos de Propiedad (integración HTTP real)', () => {
  const RUN = `TEST-DOC-${Date.now()}`;
  const almacenamiento = new AlmacenamientoEnMemoria();

  let app: INestApplication;
  let prisma: PrismaService;
  let agente: Navegador;
  let admin: Navegador;
  let propiedadId: string;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([OperacionInmobiliariaModule], [{ provide: STORAGE_SERVICE, useValue: almacenamiento }]));
    const usuarios = await usuariosSeed(prisma);
    agente = await sesion(app, usuarios.agente.email);
    admin = await sesion(app, usuarios.admin.email);
    const res = await agente
      .post('/api/propiedades')
      .send({ tipoPropiedadCodigo: 'casa', direccionCalle: `${RUN} Documentos`, direccionAltura: '1' });
    propiedadId = res.body.id;
  }, 30_000);

  afterAll(async () => {
    await prisma.propiedad.deleteMany({ where: { direccionCalle: { startsWith: RUN } } });
    await prisma.$disconnect();
    await app.close();
  });

  const subir = (cuerpo: Buffer, nombre: string, tipo: string, categoria?: string) => {
    const req = agente.post(`/api/propiedades/${propiedadId}/documentos`);
    if (categoria) void req.field('categoria', categoria);
    return req.field('descripcion', 'Copia simple').attach('archivo', cuerpo, { filename: nombre, contentType: tipo });
  };

  it('sin sesión no se listan ni se descargan', async () => {
    expect((await anonimo(app).get(`/api/propiedades/${propiedadId}/documentos`)).status).toBe(401);
  });

  it('sube un PDF con categoría, lo lista con su autor y lo sirve con su nombre', async () => {
    const res = await subir(PDF, 'Escritura Mitre 1250.pdf', 'application/pdf', 'ESCRITURA');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ categoria: 'ESCRITURA', descripcion: 'Copia simple', nombreOriginal: 'Escritura Mitre 1250.pdf' });
    expect(res.body.subidoPor.nombreCompleto).toBeTruthy();

    const lista = await agente.get(`/api/propiedades/${propiedadId}/documentos`);
    expect(lista.body.map((d: { id: string }) => d.id)).toContain(res.body.id);
    expect(JSON.stringify(lista.body)).not.toContain('storageKey');

    const archivo = await agente.get(`/api/propiedades/${propiedadId}/documentos/${res.body.id}/archivo`).buffer(true);
    expect(archivo.status).toBe(200);
    expect(archivo.headers['content-type']).toContain('application/pdf');
    expect(archivo.headers['content-disposition']).toContain(encodeURIComponent('Escritura Mitre 1250.pdf'));
  });

  it('rechaza un archivo que no es lo que dice ser y una categoría inexistente', async () => {
    expect((await subir(Buffer.from('MZ ejecutable'), 'factura.pdf', 'application/pdf')).status).toBe(400);
    expect((await subir(PDF, 'a.pdf', 'application/pdf', 'SECRETO')).status).toBe(400);
  });

  it('solo el administrador borra, y el archivo se va del almacenamiento', async () => {
    const { body } = await subir(PDF, 'plano.pdf', 'application/pdf', 'PLANO');
    const objetosAntes = almacenamiento.objetos.size;
    expect((await agente.delete(`/api/propiedades/${propiedadId}/documentos/${body.id}`)).status).toBe(403);
    expect((await admin.delete(`/api/propiedades/${propiedadId}/documentos/${body.id}`)).status).toBe(204);
    expect(almacenamiento.objetos.size).toBe(objetosAntes - 1);
    expect((await agente.get(`/api/propiedades/${propiedadId}/documentos/${body.id}/archivo`)).status).toBe(404);
  });
});

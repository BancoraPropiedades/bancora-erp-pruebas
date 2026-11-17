import { Readable } from 'node:stream';
import type { INestApplication } from '@nestjs/common';
import sharp from 'sharp';
import { DiferenciasWebService } from '@domains/operacion-inmobiliaria/application/diferencias-web.service';
import { OperacionInmobiliariaModule } from '@domains/operacion-inmobiliaria/operacion-inmobiliaria.module';
import {
  GLASSPROP_FEED_CLIENT,
  type FeedAtributo,
  type FeedPropiedad,
  type GlasspropFeedClient,
} from '@infrastructure/feed-glassprop/glassprop-feed.client';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { STORAGE_SERVICE, type StorageService } from '@infrastructure/storage/storage.service.interface';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

class AlmacenamientoEnMemoria implements StorageService {
  readonly objetos = new Map<string, Buffer>();
  upload(p: { key: string; body: Buffer | Uint8Array; contentType: string }) {
    this.objetos.set(p.key, Buffer.from(p.body));
    return Promise.resolve({ key: p.key, bucket: 'memoria', sizeBytes: p.body.byteLength, contentType: p.contentType });
  }
  getSignedDownloadUrl(key: string) {
    return Promise.resolve(key);
  }
  download(key: string) {
    return Promise.resolve({ body: Readable.from(this.objetos.get(key) ?? Buffer.alloc(0)) });
  }
  delete(key: string) {
    this.objetos.delete(key);
    return Promise.resolve();
  }
}

/**
 * Importación de propiedades del feed web (2026-10-01) por HTTP real contra
 * Postgres real, con el feed y el almacenamiento simulados. Ids de feed
 * altos y únicos por corrida para no chocar con datos reales.
 */
describe('Operación Inmobiliaria — importación del feed web (integración HTTP real)', () => {
  const base = 900_000_000 + (Date.now() % 1_000_000);
  const ids = { nueva: base, previa: base + 1, recien: base + 2 };
  const RUN = `TEST-FEED-${base}`;
  const almacenamiento = new AlmacenamientoEnMemoria();
  let fotoGrande: Buffer;

  const atributos: FeedAtributo[] = [
    { id: 1, codAttribute: 'room_amount', nameAttribute: 'Ambientes', typeAttribute: 'number', attribute_group: { nameAttributeGroup: 'Información básica' } },
    { id: 24, codAttribute: 'Agua Corriente', nameAttribute: 'Agua Corriente', typeAttribute: 'boolean', attribute_group: { nameAttributeGroup: 'Servicios' } },
    { id: 53, codAttribute: 'Amoblado', nameAttribute: 'Amoblado', typeAttribute: 'boolean', attribute_group: { nameAttributeGroup: 'Otras' } },
    { id: 73, codAttribute: 'Pileta', nameAttribute: 'Pileta', typeAttribute: 'boolean', attribute_group: { nameAttributeGroup: 'Otras' } },
  ];
  const propiedadFeed = (id: number, titulo: string, fotos: number): FeedPropiedad => ({
    id,
    fake_address: titulo,
    address: titulo,
    street: null,
    number: null,
    floor: null,
    apartment: null,
    neighborhood: 'Centro',
    city: 'Bariloche',
    lat: -41.13,
    lng: -71.3,
    isFakeAddress: 1,
    showPriceOnWeb: 1,
    desProperty: 'Descripción de prueba.',
    publication_title: titulo,
    referenceCode: `REF-${id}`,
    created_at: '2026-09-01 10:00:00+00:00',
    property_type: { nameType: 'Departamento' },
    property_operation: [{ codType: 'V', price: '99000.00', codCurrency: 'USD', from: '2026-09-01 10:00:00' }],
    property_attribute_value: [
      { idAttribute: 1, value: '3' },
      { idAttribute: 24, value: '1' },
      { idAttribute: 53, value: '1' },
      { idAttribute: 73, value: '1' },
    ],
    main_asset: [{ id: id * 10, path: `/f/${id}-0.webp`, order: 0 }],
    asset: Array.from({ length: fotos - 1 }, (_, i) => ({ id: id * 10 + i + 1, path: `/f/${id}-${i + 1}.webp`, order: i + 1 })),
  });

  // Lo que publica la web en cada momento del test (el diagnóstico la cambia).
  let publicadas = () => [propiedadFeed(ids.nueva, `${RUN} Depto nuevo`, 3), propiedadFeed(ids.previa, `${RUN} Cargada a mano`, 2)];
  let descargas = 0;
  const feed: GlasspropFeedClient = {
    propiedadesPublicadas: () => Promise.resolve(publicadas()),
    atributos: () => Promise.resolve(atributos),
    descargarFoto: () => {
      descargas++;
      return Promise.resolve(fotoGrande);
    },
  };

  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let previaId: string;

  beforeAll(async () => {
    fotoGrande = await sharp({ create: { width: 3200, height: 2000, channels: 3, background: '#b45309' } }).webp().toBuffer();
    ({ app, prisma } = await crearAppHttp(
      [OperacionInmobiliariaModule],
      [
        { provide: STORAGE_SERVICE, useValue: almacenamiento },
        { provide: GLASSPROP_FEED_CLIENT, useValue: feed },
      ],
    ));
    const usuarios = await usuariosSeed(prisma);
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);

    // Propiedad cargada a mano antes del importador, con una foto propia: se vincula, no se duplica ni se le agregan fotos.
    const previa = await admin
      .post('/api/propiedades')
      .send({ tipoPropiedadCodigo: 'departamento', direccionCalle: `${RUN} Previa`, direccionAltura: '1' });
    previaId = previa.body.id;
    await admin.post('/api/ofertas').send({
      propiedadId: previaId,
      operacionCodigo: 'venta',
      precio: 1,
      monedaCodigo: 'USD',
      estadoPublicacionCodigo: 'publicada',
      vigenteDesde: '2026-09-01',
      codigoReferencia: `FEED-${ids.previa}`,
    });
    const jpeg = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#000' } }).jpeg().toBuffer();
    await admin.post(`/api/propiedades/${previaId}/imagenes`).attach('archivo', jpeg, { filename: 'mia.jpg', contentType: 'image/jpeg' });
  }, 60_000);

  afterAll(async () => {
    const propiedades = await prisma.propiedad.findMany({
      where: { OR: [{ referenciaExterna: { in: [`glassprop:${ids.nueva}`, `glassprop:${ids.previa}`, `glassprop:${ids.recien}`] } }, { direccionCalle: { startsWith: RUN } }] },
      select: { id: true },
    });
    const pids = propiedades.map((p) => p.id);
    const ofertas = await prisma.oferta.findMany({ where: { propiedadId: { in: pids } }, select: { id: true } });
    await prisma.ofertaCaracteristica.deleteMany({ where: { ofertaId: { in: ofertas.map((o) => o.id) } } });
    await prisma.oferta.deleteMany({ where: { propiedadId: { in: pids } } });
    await prisma.propiedadImagen.deleteMany({ where: { propiedadId: { in: pids } } });
    await prisma.propiedadNota.deleteMany({ where: { propiedadId: { in: pids } } });
    await prisma.diferenciaWebIgnorada.deleteMany({ where: { clave: { endsWith: String(ids.recien) } } });
    await prisma.propiedad.deleteMany({ where: { id: { in: pids } } });
    await prisma.$disconnect();
    await app.close();
  });

  async function esperarFin(navegador: Navegador) {
    for (let i = 0; i < 100; i++) {
      const res = await navegador.get('/api/importaciones/feed-propiedades');
      if (res.body.estado !== 'en_curso') return res.body;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('La importación no terminó a tiempo.');
  }

  it('solo un administrador puede importar', async () => {
    expect((await anonimo(app).post('/api/importaciones/feed-propiedades')).status).toBe(401);
    expect((await agente.post('/api/importaciones/feed-propiedades')).status).toBe(403);
  });

  it('importa: crea la nueva con oferta, características y fotos achicadas; vincula la cargada a mano', async () => {
    const inicio = await admin.post('/api/importaciones/feed-propiedades');
    expect(inicio.status).toBe(202);
    const fin = await esperarFin(admin);
    expect(fin).toMatchObject({ estado: 'terminada', total: 2, procesadas: 2, creadas: 1, vinculadas: 1, fotosSubidas: 3 });
    expect(fin.errores).toEqual([]);

    const nueva = await prisma.propiedad.findUnique({
      where: { referenciaExterna: `glassprop:${ids.nueva}` },
      include: {
        ofertas: { include: { caracteristicas: { include: { caracteristica: true } } } },
        caracteristicas: { include: { caracteristica: true } },
        imagenes: { orderBy: { orden: 'asc' } },
      },
    });
    expect(nueva).toMatchObject({ ambientes: 3, servicios: 'Agua Corriente', direccionAltura: 's/n', estado: 'DISPONIBLE' });
    expect(nueva!.ofertas).toHaveLength(1);
    expect(nueva!.ofertas[0]!.linkPublicacion).toBe(`https://feed.bancorapropiedades.com.ar/property/${ids.nueva}`);
    // Comerciales en la Oferta, físicas en la Propiedad (2026-10-10).
    expect(nueva!.ofertas[0]!.caracteristicas.map((c) => c.caracteristica.codigo)).toEqual(['amoblado']);
    expect(nueva!.caracteristicas.map((c) => c.caracteristica.codigo)).toEqual(['pileta']);
    expect(nueva!.imagenes.map((i) => [i.nombreOriginal, i.ancho, i.alto])).toEqual([
      [`glassprop-${ids.nueva * 10}.webp`, 1600, 1000],
      [`glassprop-${ids.nueva * 10 + 1}.webp`, 1600, 1000],
      [`glassprop-${ids.nueva * 10 + 2}.webp`, 1600, 1000],
    ]);

    const previa = await prisma.propiedad.findUnique({ where: { id: previaId }, include: { imagenes: true, ofertas: true } });
    expect(previa!.referenciaExterna).toBe(`glassprop:${ids.previa}`);
    expect(previa!.imagenes.map((i) => i.nombreOriginal)).toEqual(['mia.jpg']);
    expect(previa!.ofertas).toHaveLength(1);
  });

  it('una segunda corrida no duplica nada', async () => {
    const descargasAntes = descargas;
    await admin.post('/api/importaciones/feed-propiedades');
    const fin = await esperarFin(admin);
    expect(fin).toMatchObject({ estado: 'terminada', creadas: 0, vinculadas: 0, existentes: 2, fotosSubidas: 0 });
    expect(descargas).toBe(descargasAntes);
    expect(await prisma.propiedad.count({ where: { referenciaExterna: `glassprop:${ids.nueva}` } })).toBe(1);
    expect(await prisma.propiedadImagen.count({ where: { propiedad: { referenciaExterna: `glassprop:${ids.nueva}` } } })).toBe(3);
  });

  describe('diagnóstico y propiedades archivadas (2026-11-12)', () => {
    const delRun = <T extends { propiedadId?: string; feedId?: number }>(lista: T[], pids: string[], fids: number[] = []) =>
      lista.filter((x) => (x.propiedadId && pids.includes(x.propiedadId)) || (x.feedId !== undefined && fids.includes(x.feedId)));

    it('compara la web con Bancora sin modificar nada: precios distintos y estado a revisar', async () => {
      expect((await agente.get('/api/importaciones/feed-propiedades/diagnostico')).status).toBe(403);
      const nueva = await prisma.propiedad.findUniqueOrThrow({ where: { referenciaExterna: `glassprop:${ids.nueva}` } });
      await prisma.propiedad.update({ where: { id: nueva.id }, data: { estado: 'VENDIDA' } });
      const antes = await prisma.propiedad.count();

      const res = await admin.get('/api/importaciones/feed-propiedades/diagnostico');
      expect(res.status).toBe(200);
      // La cargada a mano tiene USD 1 en Bancora y USD 99000 en la web.
      expect(delRun(res.body.preciosDistintos, [previaId])).toEqual([
        expect.objectContaining({ propiedadId: previaId, enLaWeb: 'USD 99000', enBancora: 'USD 1' }),
      ]);
      expect(delRun(res.body.estadoARevisar, [nueva.id])).toEqual([expect.objectContaining({ estado: 'VENDIDA' })]);
      expect(await prisma.propiedad.count()).toBe(antes);
    });

    it('detecta nuevas y ya no publicadas; una archivada no cuenta ni se toca al importar', async () => {
      publicadas = () => [propiedadFeed(ids.nueva, `${RUN} Depto nuevo`, 3), propiedadFeed(ids.recien, `${RUN} Recién publicada`, 1)];
      const res = await admin.get('/api/importaciones/feed-propiedades/diagnostico');
      expect(delRun(res.body.nuevas, [], [ids.recien])).toEqual([expect.objectContaining({ feedId: ids.recien, precio: 'USD 99000' })]);
      expect(delRun(res.body.yaNoPublicadas, [previaId])).toEqual([expect.objectContaining({ propiedadId: previaId })]);

      // Archivar: solo el administrador; sale del listado y del diagnóstico.
      expect((await agente.post(`/api/propiedades/${previaId}/archivar`)).status).toBe(403);
      const archivada = await admin.post(`/api/propiedades/${previaId}/archivar`);
      expect(archivada.status).toBe(200);
      expect(archivada.body.archivadaAt).not.toBeNull();
      const lista = (await agente.get('/api/propiedades').query({ q: RUN })).body as { id: string }[];
      expect(lista.some((p) => p.id === previaId)).toBe(false);
      const archivo = (await agente.get('/api/propiedades').query({ q: RUN, archivadas: 'true' })).body as { id: string }[];
      expect(archivo.map((p) => p.id)).toEqual([previaId]);
      const otra = await admin.get('/api/importaciones/feed-propiedades/diagnostico');
      expect(delRun(otra.body.yaNoPublicadas, [previaId])).toEqual([]);

      // Si la web la vuelve a publicar, la importación no le agrega nada.
      publicadas = () => [propiedadFeed(ids.previa, `${RUN} Cargada a mano`, 2)];
      const fotosAntes = await prisma.propiedadImagen.count({ where: { propiedadId: previaId } });
      await admin.post('/api/importaciones/feed-propiedades');
      await esperarFin(admin);
      expect(await prisma.propiedadImagen.count({ where: { propiedadId: previaId } })).toBe(fotosAntes);

      expect((await admin.post(`/api/propiedades/${previaId}/desarchivar`)).body.archivadaAt).toBeNull();
    });
  });

  describe('aplicar las diferencias desde la app (2026-11-17)', () => {
    const aplicar = (navegador: Navegador, body: Record<string, unknown>) =>
      navegador.post('/api/importaciones/feed-propiedades/diferencias/aplicar').send(body);
    const buscar = <T extends { clave: string; propiedadId?: string; feedId?: number }>(lista: T[], id: string | number) =>
      lista.find((x) => x.propiedadId === id || x.feedId === id);
    let nuevaId: string;

    it('precio de la web, volver a disponible e importar una nueva', async () => {
      publicadas = () => [
        propiedadFeed(ids.nueva, `${RUN} Depto nuevo`, 3),
        propiedadFeed(ids.previa, `${RUN} Cargada a mano`, 2),
        propiedadFeed(ids.recien, `${RUN} Recién publicada`, 1),
      ];
      nuevaId = (await prisma.propiedad.findUniqueOrThrow({ where: { referenciaExterna: `glassprop:${ids.nueva}` } })).id;
      const r = (await admin.get('/api/importaciones/feed-propiedades/diagnostico')).body;
      const precio = buscar(r.preciosDistintos, previaId)!;
      const estado = buscar(r.estadoARevisar, nuevaId)!;
      const nueva = buscar(r.nuevas, ids.recien)!;
      expect(precio.clave).toBe(`precio:${previaId}:venta:USD 99000`);

      expect((await aplicar(agente, { clave: precio.clave, accion: 'actualizar_precio' })).status).toBe(403);
      // Una acción que no corresponde a esa diferencia.
      expect((await aplicar(admin, { clave: precio.clave, accion: 'archivar' })).status).toBe(400);

      const p = await aplicar(admin, { clave: precio.clave, accion: 'actualizar_precio' });
      expect(p.status).toBe(200);
      const oferta = await prisma.oferta.findFirstOrThrow({ where: { propiedadId: previaId, vigenteHasta: null } });
      expect(Number(oferta.precio)).toBe(99000);

      expect((await aplicar(admin, { clave: estado.clave, accion: 'cambiar_estado' })).status).toBe(200);
      expect((await prisma.propiedad.findUniqueOrThrow({ where: { id: nuevaId } })).estado).toBe('DISPONIBLE');
      expect(await prisma.propiedadNota.count({ where: { propiedadId: nuevaId, tipo: 'CAMBIO_ESTADO', estadoNuevo: 'DISPONIBLE' } })).toBe(1);

      expect((await aplicar(admin, { clave: nueva.clave, accion: 'importar' })).status).toBe(200);
      expect(await prisma.propiedad.count({ where: { referenciaExterna: `glassprop:${ids.recien}` } })).toBe(1);

      // La última revisión ya no muestra lo resuelto.
      const ultima = (await admin.get('/api/importaciones/feed-propiedades/diagnostico/ultima')).body;
      expect(ultima.id).toBe(r.id);
      expect(ultima.pendientes).toBe(r.pendientes - 3);
      expect(buscar(ultima.preciosDistintos, previaId)).toBeUndefined();
    });

    it('ya no publicadas: se elige el estado; lo ignorado no vuelve a aparecer', async () => {
      publicadas = () => [propiedadFeed(ids.previa, `${RUN} Cargada a mano`, 2)];
      const r = (await admin.get('/api/importaciones/feed-propiedades/diagnostico')).body;
      const recienId = (await prisma.propiedad.findUniqueOrThrow({ where: { referenciaExterna: `glassprop:${ids.recien}` } })).id;
      const deNueva = buscar(r.yaNoPublicadas, nuevaId)!;
      const deRecien = buscar(r.yaNoPublicadas, recienId)!;

      expect((await aplicar(admin, { clave: deNueva.clave, accion: 'cambiar_estado' })).status).toBe(400);
      expect((await aplicar(admin, { clave: deNueva.clave, accion: 'cambiar_estado', estado: 'ALQUILADA' })).status).toBe(200);
      expect((await prisma.propiedad.findUniqueOrThrow({ where: { id: nuevaId } })).estado).toBe('ALQUILADA');

      expect((await aplicar(admin, { clave: deRecien.clave, accion: 'ignorar' })).status).toBe(200);
      const otra = (await admin.get('/api/importaciones/feed-propiedades/diagnostico')).body;
      expect(buscar(otra.yaNoPublicadas, recienId)).toBeUndefined();
      await prisma.diferenciaWebIgnorada.deleteMany({ where: { clave: deRecien.clave } });
    });

    it('la revisión nocturna corre una vez, a las 5 de Argentina', async () => {
      const servicio = app.get(DiferenciasWebService);
      const cincoYCuarto = new Date('2031-03-10T08:15:00Z'); // 05:15 en Argentina
      await prisma.revisionWeb.deleteMany({ where: { automatica: true, revisadaEn: { gte: new Date('2031-03-10T03:00:00Z') } } });
      expect(await servicio.revisionNocturna(new Date('2031-03-10T13:00:00Z'))).toBe(false);
      // La guardada queda con la fecha real; para el test basta con que la de "hoy" no exista todavía.
      expect(await servicio.revisionNocturna(cincoYCuarto)).toBe(true);
      const ultima = await prisma.revisionWeb.findFirstOrThrow({ orderBy: { revisadaEn: 'desc' } });
      expect(ultima.automatica).toBe(true);
    });
  });
});

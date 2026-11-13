import type { INestApplication } from '@nestjs/common';
import { ComercialModule } from '@domains/comercial/comercial.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

/**
 * Importación de Contactos desde un CSV (2026-11-12, punto 4.3 del plan de
 * mejoras), por HTTP real: previsualizar, confirmar, no duplicar y permisos.
 */
describe('Comercial — importación de contactos (integración HTTP real)', () => {
  const RUN = `TEST-IMPCSV-${Date.now()}`;
  // Teléfonos únicos por corrida (los últimos 8 dígitos del timestamp).
  const base = String(Date.now()).slice(-8);
  const tel = (n: number) => `54929${(Number(base) + n).toString().padStart(8, '0')}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Navegador;
  let agente: Navegador;
  let existenteId: string;

  const csv = [
    'country_code,country_name,phone_number,formatted_phone,is_my_contact,saved_name,public_name,is_business,is_admin,labels',
    `54,Argentina,${tel(1)},+${tel(1)},true,${RUN} Ana,Ana,false,false,`,
    `54,Argentina,${tel(2)},+${tel(2)},true,${RUN} Beto,Beto,false,false,`,
    `54,Argentina,${tel(3)},+${tel(3)},false,,Sin agendar,false,false,`,
    `54,Argentina,${tel(4)},+${tel(4)},true,${RUN} Ya cargada,Caro,false,false,`,
  ].join('\n');

  const subir = (navegador: Navegador, paso: 'previsualizar' | 'confirmar', contenido = csv, nombre = 'contactos.csv') =>
    navegador.post(`/api/contactos/importacion/${paso}`).attach('archivo', Buffer.from(contenido, 'utf-8'), { filename: nombre, contentType: 'text/csv' });

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([ComercialModule]));
    const usuarios = await usuariosSeed(prisma);
    admin = await sesion(app, usuarios.admin.email);
    agente = await sesion(app, usuarios.agente.email);
    // Ya estaba cargada a mano, con el teléfono escrito de otra forma.
    const dni = await prisma.catalogoValor.findFirstOrThrow({ where: { codigo: 'DNI', catalogoTipo: { codigo: 'tipo_documento' } } });
    const local = tel(4).slice(-10);
    existenteId = (
      await prisma.contacto.create({
        data: { tipoPersona: 'FISICA', tipoDocumentoId: dni.id, numeroDocumento: `${RUN}-dni`, nombreCompleto: `${RUN} Carolina`, telefono: `0${local.slice(0, 3)} ${local.slice(3)}` },
      })
    ).id;
  }, 30_000);

  afterAll(async () => {
    const contactos = await prisma.contacto.findMany({ where: { nombreCompleto: { startsWith: RUN } }, select: { id: true } });
    const ids = contactos.map((c) => c.id);
    const items = await prisma.importacionItem.findMany({ where: { contactoId: { in: ids } }, select: { importacionId: true } });
    const importaciones = [...new Set(items.map((i) => i.importacionId))];
    await prisma.importacionItem.deleteMany({ where: { importacionId: { in: importaciones } } });
    await prisma.importacion.deleteMany({ where: { id: { in: importaciones } } });
    await prisma.contacto.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
    await app.close();
  });

  it('solo un administrador importa; el archivo tiene que ser CSV con nombre y teléfono', async () => {
    expect((await anonimo(app).post('/api/contactos/importacion/previsualizar')).status).toBe(401);
    expect((await subir(agente, 'previsualizar')).status).toBe(403);
    expect((await subir(admin, 'previsualizar', csv, 'contactos.xlsx')).status).toBe(400);
    const sinColumnas = await subir(admin, 'previsualizar', 'foo,bar\n1,2');
    expect(sinColumnas.status).toBe(400);
    expect(sinColumnas.body.message).toMatch(/nombre y teléfono/);
  });

  it('previsualiza sin crear nada: nuevas, ya existentes (aunque el teléfono esté escrito distinto) y sin nombre', async () => {
    const antes = await prisma.contacto.count();
    const res = await subir(admin, 'previsualizar');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ formato: 'whatsapp', totalFilas: 4, sinNombre: 1 });
    expect(res.body.nuevas.map((n: { nombre: string }) => n.nombre)).toEqual([`${RUN} Ana`, `${RUN} Beto`]);
    expect(res.body.yaExisten).toEqual([expect.objectContaining({ nombre: `${RUN} Ya cargada`, contacto: { id: existenteId, nombreCompleto: `${RUN} Carolina` } })]);
    expect(await prisma.contacto.count()).toBe(antes);
  });

  it('confirmar crea solo las nuevas, sin tocar la existente; repetirlo no duplica', async () => {
    const res = await subir(admin, 'confirmar');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ creados: 2, yaExistian: 1, sinNombre: 1, errores: 0 });
    const ana = await prisma.contacto.findFirstOrThrow({ where: { nombreCompleto: `${RUN} Ana` }, include: { tipoDocumento: true } });
    expect(ana).toMatchObject({ numeroDocumento: tel(1), telefono: `+${tel(1)}` });
    expect(ana.tipoDocumento.codigo).toBe('SIN_DOC');
    expect((await prisma.contacto.findUniqueOrThrow({ where: { id: existenteId } })).nombreCompleto).toBe(`${RUN} Carolina`);

    const importacion = await prisma.importacion.findUniqueOrThrow({ where: { id: res.body.importacionId }, include: { items: true } });
    expect(importacion).toMatchObject({ estado: 'COMPLETADA' });
    expect(importacion.items).toHaveLength(2);

    const otraVez = await subir(admin, 'confirmar');
    expect(otraVez.body).toMatchObject({ creados: 0, yaExistian: 3 });
  });
});

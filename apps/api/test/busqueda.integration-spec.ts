import type { INestApplication } from '@nestjs/common';
import { PlataformaModule } from '@domains/plataforma/plataforma.module';
import type { PrismaService } from '@infrastructure/persistence/prisma.service';
import { anonimo, crearAppHttp, type Navegador, sesion, usuariosSeed } from './helpers/app-http';

interface Resultado {
  id: string;
  grupo: string;
  titulo: string;
  detalle: string;
  href: string;
}

/**
 * Buscador general del encabezado (2026-11-17), por HTTP real: busca en
 * todo el sistema sin distinguir acentos, teléfonos por dígitos, y las
 * notas personales solo del autor.
 */
describe('Plataforma — buscador general (integración HTTP real)', () => {
  // Una palabra rara para no chocar con datos existentes.
  const CLAVE = `zqx${Date.now().toString(36)}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let agente: Navegador;
  let otro: Navegador;
  let agenteId: string;
  const telefono = `+54 9 294 ${String(Date.now()).slice(-7)}`;

  beforeAll(async () => {
    ({ app, prisma } = await crearAppHttp([PlataformaModule]));
    const usuarios = await usuariosSeed(prisma);
    agenteId = usuarios.agente.id;
    agente = await sesion(app, usuarios.agente.email);
    otro = await sesion(app, usuarios.otroAgente.email);

    const valor = async (tipo: string, codigo: string) =>
      (await prisma.catalogoValor.findFirstOrThrow({ where: { codigo, catalogoTipo: { codigo: tipo } } })).id;
    await prisma.contacto.create({
      data: { tipoPersona: 'FISICA', tipoDocumentoId: await valor('tipo_documento', 'DNI'), numeroDocumento: CLAVE, nombreCompleto: `Lucía Pérez ${CLAVE}`, telefono },
    });
    await prisma.propiedad.create({ data: { tipoPropiedadId: await valor('tipo_propiedad', 'casa'), direccionCalle: `Calle ${CLAVE}`, direccionAltura: '10' } });
    await prisma.tarea.create({ data: { titulo: `Llamar a ${CLAVE}`, asignadoAId: agenteId } });
    await prisma.notaPersonal.create({ data: { autorId: agenteId, titulo: `Nota ${CLAVE}`, contenido: 'privada' } });
  }, 30_000);

  afterAll(async () => {
    await prisma.notaPersonal.deleteMany({ where: { titulo: { contains: CLAVE } } });
    await prisma.tarea.deleteMany({ where: { titulo: { contains: CLAVE } } });
    await prisma.propiedad.deleteMany({ where: { direccionCalle: { contains: CLAVE } } });
    await prisma.contacto.deleteMany({ where: { numeroDocumento: CLAVE } });
    await prisma.$disconnect();
    await app.close();
  });

  const buscar = async (navegador: Navegador, q: string) => (await navegador.get('/api/busqueda').query({ q })).body.resultados as Resultado[];

  it('requiere sesión y al menos 2 caracteres', async () => {
    expect((await anonimo(app).get('/api/busqueda').query({ q: CLAVE })).status).toBe(401);
    expect((await agente.get('/api/busqueda').query({ q: 'a' })).status).toBe(400);
  });

  it('encuentra en contactos, propiedades, tareas y notas propias, sin distinguir acentos ni mayúsculas', async () => {
    const r = await buscar(agente, `LUCIA PEREZ ${CLAVE}`);
    expect(r).toEqual([expect.objectContaining({ grupo: 'contactos', titulo: `Lucía Pérez ${CLAVE}`, detalle: telefono })]);

    const grupos = (await buscar(agente, CLAVE)).map((x) => x.grupo).sort();
    expect(grupos).toEqual(['contactos', 'notas', 'propiedades', 'tareas']);
  });

  it('un teléfono se encuentra por sus dígitos, aunque se escriba distinto', async () => {
    const digitos = telefono.replace(/\D/g, '').slice(-7);
    const r = await buscar(agente, `${digitos.slice(0, 3)}-${digitos.slice(3)}`);
    expect(r.some((x) => x.grupo === 'contactos' && x.titulo.includes(CLAVE))).toBe(true);
  });

  it('las notas personales de otro no aparecen', async () => {
    const r = await buscar(otro, CLAVE);
    expect(r.some((x) => x.grupo === 'notas')).toBe(false);
    expect(r.some((x) => x.grupo === 'contactos')).toBe(true);
  });

  it('los comodines de SQL se buscan como texto', async () => {
    expect(await buscar(agente, `%${CLAVE.slice(0, 2)}_`)).toEqual([]);
  });
});

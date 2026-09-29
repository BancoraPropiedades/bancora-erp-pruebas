/**
 * Alta de un Usuario real (o restablecimiento de su contraseña) sin tocar
 * la base a mano. Interactivo: pide email, nombre, rol y contraseña (oculta,
 * con confirmación) y guarda solo el hash argon2 — la contraseña nunca queda
 * en código, en argumentos de línea de comandos ni en el historial.
 *
 * Si el email ya existe no lo pisa: ofrece restablecer la contraseña (y
 * reactivarlo si estaba desactivado), con confirmación explícita.
 *
 * Uso local:        pnpm --filter @bancora/api usuario:crear
 * Uso producción:   DATABASE_URL="<URL del Session pooler de Supabase>" pnpm --filter @bancora/api usuario:crear
 */
import * as argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import { LARGO_MINIMO_PASSWORD } from '../src/domains/plataforma/infrastructure/dto/cambiar-password.dto';
import { AccessRole } from '../src/infrastructure/permissions/access-role.enum';
import { preguntar, preguntarOculto } from './consola';

const ROLES = Object.values(AccessRole) as string[];
const prisma = new PrismaClient();

async function pedirPassword(): Promise<string> {
  for (;;) {
    const password = await preguntarOculto(`Contraseña (mínimo ${LARGO_MINIMO_PASSWORD} caracteres): `);
    if (password.length < LARGO_MINIMO_PASSWORD) {
      console.log(`  Muy corta — mínimo ${LARGO_MINIMO_PASSWORD} caracteres.`);
      continue;
    }
    const confirmacion = await preguntarOculto('Repetir contraseña: ');
    if (confirmacion !== password) {
      console.log('  No coinciden, de nuevo.');
      continue;
    }
    return password;
  }
}

async function main(): Promise<void> {
  const email = (await preguntar('Email: ')).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email inválido.');

  const existente = await prisma.usuario.findUnique({ where: { email } });
  if (existente) {
    const estado = existente.deletedAt ? 'DESACTIVADO' : 'activo';
    console.log(`Ya existe: ${existente.nombreCompleto} (${existente.rolAcceso}, ${estado}).`);
    const respuesta = await preguntar('¿Restablecer su contraseña' + (existente.deletedAt ? ' y reactivarlo' : '') + '? (si/no): ');
    if (respuesta.toLowerCase() !== 'si') {
      console.log('Sin cambios.');
      return;
    }
    const passwordHash = await argon2.hash(await pedirPassword());
    await prisma.usuario.update({ where: { id: existente.id }, data: { passwordHash, deletedAt: null } });
    console.log(`Contraseña restablecida para ${email}.`);
    return;
  }

  const nombreCompleto = await preguntar('Nombre completo: ');
  if (!nombreCompleto) throw new Error('El nombre es obligatorio.');

  const rolAcceso = await preguntar(`Rol (${ROLES.join(' / ')}): `);
  if (!ROLES.includes(rolAcceso)) throw new Error(`Rol inválido: "${rolAcceso}".`);

  const passwordHash = await argon2.hash(await pedirPassword());
  const usuario = await prisma.usuario.create({ data: { email, nombreCompleto, rolAcceso, passwordHash } });
  console.log(`Usuario creado: ${usuario.nombreCompleto} <${usuario.email}> — ${usuario.rolAcceso}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

/**
 * Desactiva un Usuario (soft delete: `deletedAt`). No borra nada — sus
 * Tareas, Leads y registros de auditoría siguen apuntando a él. Desde el
 * próximo request la API rechaza sus tokens (`JwtStrategy.validate`) y ya
 * no puede iniciar sesión. Se reactiva con `usuario:crear` (restablecer).
 *
 * Uso local:        pnpm --filter @bancora/api usuario:desactivar
 * Uso producción:   DATABASE_URL="<URL del Session pooler de Supabase>" pnpm --filter @bancora/api usuario:desactivar
 */
import { PrismaClient } from '@prisma/client';
import { preguntar } from './consola';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const email = (await preguntar('Email del usuario a desactivar: ')).toLowerCase();
  const usuario = await prisma.usuario.findUnique({ where: { email } });
  if (!usuario) throw new Error(`No existe un usuario con email ${email}.`);
  if (usuario.deletedAt) {
    console.log(`${email} ya estaba desactivado.`);
    return;
  }
  const respuesta = await preguntar(`Desactivar a ${usuario.nombreCompleto} (${usuario.rolAcceso})? (si/no): `);
  if (respuesta.toLowerCase() !== 'si') {
    console.log('Sin cambios.');
    return;
  }
  await prisma.usuario.update({ where: { id: usuario.id }, data: { deletedAt: new Date() } });
  console.log(`${email} desactivado.`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

import { Injectable } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';

/**
 * Caso de uso: lectura de Usuarios. Implementación mínima (sin login,
 * sin alta/edición) — solo lo necesario para que el CRM pueda listar
 * agentes disponibles y mostrar nombres en vez de UUIDs. El alta de
 * Usuarios y el login real quedan para cuando se implemente el dominio
 * Plataforma completo.
 */
// `select` explícito, no el resultado plano de `findMany` — Usuario tiene
// `passwordHash` (feat/auth-mvp) desde después de escrito este service, y
// este resultado viaja tal cual en la respuesta de `GET /usuarios` (usado
// por cualquier usuario autenticado para resolver nombres en selects) —
// nunca debe alcanzar al cliente un hash de contraseña, ni siquiera argon2.
const SELECT_USUARIO_PUBLICO = { id: true, nombreCompleto: true, email: true, rolAcceso: true } as const;

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  listarActivos() {
    return this.prisma.usuario.findMany({
      where: { deletedAt: null },
      orderBy: { nombreCompleto: 'asc' },
      select: SELECT_USUARIO_PUBLICO,
    });
  }

  async obtenerNombres(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
    const idsValidos = [...new Set(ids.filter((id): id is string => Boolean(id)))];
    if (idsValidos.length === 0) return new Map();
    const usuarios = await this.prisma.usuario.findMany({ where: { id: { in: idsValidos } } });
    return new Map(usuarios.map((u) => [u.id, u.nombreCompleto]));
  }
}

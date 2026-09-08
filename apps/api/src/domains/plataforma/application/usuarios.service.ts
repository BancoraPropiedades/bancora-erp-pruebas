import { Injectable } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';

/**
 * Caso de uso: lectura de Usuarios. Implementación mínima (sin login,
 * sin alta/edición) — solo lo necesario para que el CRM pueda listar
 * agentes disponibles y mostrar nombres en vez de UUIDs. El alta de
 * Usuarios y el login real quedan para cuando se implemente el dominio
 * Plataforma completo.
 */
@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  listarActivos() {
    return this.prisma.usuario.findMany({
      where: { deletedAt: null },
      orderBy: { nombreCompleto: 'asc' },
    });
  }

  async obtenerNombres(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
    const idsValidos = [...new Set(ids.filter((id): id is string => Boolean(id)))];
    if (idsValidos.length === 0) return new Map();
    const usuarios = await this.prisma.usuario.findMany({ where: { id: { in: idsValidos } } });
    return new Map(usuarios.map((u) => [u.id, u.nombreCompleto]));
  }
}

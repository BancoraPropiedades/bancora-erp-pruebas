import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';

/**
 * Caso de uso: lectura de Propiedad (docs/02_DATABASE_DESIGN.md §6,
 * ampliada v1.2 con composición física). Implementación mínima: sin
 * alta/edición todavía — el módulo Propiedades completo (fotos, estado,
 * Titularidad) es una etapa futura; acá solo se lee lo que el CRM necesita
 * para construir Ofertas y mostrarlas.
 */
@Injectable()
export class PropiedadesService {
  constructor(private readonly prisma: PrismaService) {}

  listar(q?: string) {
    return this.prisma.propiedad.findMany({
      where: {
        deletedAt: null,
        ...(q
          ? {
              OR: [
                { direccionCalle: { contains: q, mode: 'insensitive' as const } },
                { direccionBarrio: { contains: q, mode: 'insensitive' as const } },
                { direccionZona: { contains: q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
      },
      include: { tipoPropiedad: true, _count: { select: { ofertas: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async obtener(id: string) {
    const propiedad = await this.prisma.propiedad.findUnique({
      where: { id },
      include: {
        tipoPropiedad: true,
        ofertas: { include: { operacion: true, moneda: true, estadoPublicacion: true } },
      },
    });
    if (!propiedad || propiedad.deletedAt) throw new NotFoundException(`Propiedad ${id} no existe.`);
    return propiedad;
  }
}

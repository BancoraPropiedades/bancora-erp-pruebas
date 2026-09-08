import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@infrastructure/persistence/prisma.service';

/**
 * Caso de uso: lectura de valores de Catálogo (docs/02_DATABASE_DESIGN.md
 * §20, Patrón E). Es el único módulo que resuelve códigos de catálogo a
 * ids — ningún otro service concatena estos códigos como texto libre.
 */
@Injectable()
export class CatalogosService {
  constructor(private readonly prisma: PrismaService) {}

  async listarPorTipo(tipoCodigo: string) {
    const tipo = await this.prisma.catalogoTipo.findUnique({ where: { codigo: tipoCodigo } });
    if (!tipo) throw new NotFoundException(`Catálogo "${tipoCodigo}" no existe.`);
    return this.prisma.catalogoValor.findMany({
      where: { catalogoTipoId: tipo.id, activo: true },
      orderBy: [{ orden: 'asc' }, { etiqueta: 'asc' }],
    });
  }

  /** Resuelve un valor de catálogo por (tipo, código) — usado por seeds y por servicios internos. */
  async obtenerId(tipoCodigo: string, valorCodigo: string): Promise<string> {
    const valor = await this.prisma.catalogoValor.findFirst({
      where: { codigo: valorCodigo, catalogoTipo: { codigo: tipoCodigo } },
    });
    if (!valor) {
      throw new NotFoundException(`Valor de catálogo "${tipoCodigo}.${valorCodigo}" no existe.`);
    }
    return valor.id;
  }
}

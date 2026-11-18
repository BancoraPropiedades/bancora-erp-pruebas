import { ForbiddenException, Injectable } from '@nestjs/common';
import { type Prisma, TipoEntidadRevisada } from '@prisma/client';
import { PrismaService } from '@infrastructure/persistence/prisma.service';

export interface CambioDeCampo {
  campo: string;
  /** Valor anterior, como texto (`null` si estaba vacío). */
  valorAnterior: string | null;
}

/**
 * Historial de ediciones (2026-11-12, fase 5 del plan de mejoras). Regla
 * del usuario: cada uno puede editar lo que escribió él, y la versión
 * anterior queda guardada — el historial sigue siendo verídico e
 * inmodificable. Lo usan la bitácora de Propiedades, las interacciones con
 * Contactos y las observaciones de las Consultas.
 */
@Injectable()
export class RevisionesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Solo el autor edita lo suyo — tampoco el administrador lo de otro. */
  exigirAutor(autorId: string, actorId: string, que = 'este texto'): void {
    if (autorId !== actorId)
      throw new ForbiddenException(`Solo quien escribió ${que} lo puede editar.`);
  }

  /** Guarda los valores anteriores de los campos que cambiaron (dentro de la transacción de la edición). */
  async registrar(
    tx: Prisma.TransactionClient,
    entidad: { tipo: TipoEntidadRevisada; id: string },
    cambios: CambioDeCampo[],
    editadoPorId: string,
  ): Promise<void> {
    if (cambios.length === 0) return;
    await tx.revisionTexto.createMany({
      data: cambios.map((c) => ({
        entidadTipo: entidad.tipo,
        entidadId: entidad.id,
        campo: c.campo,
        valorAnterior: c.valorAnterior,
        editadoPorId,
      })),
    });
  }

  listar(entidadTipo: TipoEntidadRevisada, entidadId: string) {
    return this.prisma.revisionTexto.findMany({
      where: { entidadTipo, entidadId },
      select: {
        id: true,
        campo: true,
        valorAnterior: true,
        editadoAt: true,
        editadoPor: { select: { id: true, nombreCompleto: true } },
      },
      orderBy: { editadoAt: 'desc' },
    });
  }
}

/** Compara valores viejos y nuevos y devuelve solo los que cambiaron (los no enviados no cuentan). */
export function camposCambiados(
  antes: Record<string, string | null>,
  despues: Record<string, string | null | undefined>,
): CambioDeCampo[] {
  return Object.entries(despues)
    .filter(([campo, nuevo]) => nuevo !== undefined && (nuevo ?? null) !== (antes[campo] ?? null))
    .map(([campo]) => ({ campo, valorAnterior: antes[campo] ?? null }));
}

export { TipoEntidadRevisada };

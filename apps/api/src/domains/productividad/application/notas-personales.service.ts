import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TipoEntidadRevisada } from '@prisma/client';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { RevisionesService, type CambioDeCampo } from '@domains/plataforma/application/revisiones.service';
import {
  cambioTextoDeItems,
  descripcionDeTarea,
  itemsComoTexto,
  leerItems,
  normalizarItems,
  tituloDeTarea,
  type ItemNota,
} from '../domain/nota-personal';
import type { ActualizarNotaPersonalDto, CrearNotaPersonalDto, ListarNotasPersonalesQuery } from '../infrastructure/dto/nota-personal.dto';
import { TareasService } from './tareas.service';

const SELECT_NOTA = {
  id: true,
  titulo: true,
  contenido: true,
  items: true,
  color: true,
  fijadaAt: true,
  archivadaAt: true,
  createdAt: true,
  updatedAt: true,
  editadaAt: true,
  contacto: { select: { id: true, nombreCompleto: true } },
  propiedad: { select: { id: true, direccionCalle: true, direccionAltura: true, direccionUnidad: true } },
} as const;

/**
 * Caso de uso: notas personales estilo Keep (2026-11-12, fase 7 del plan de
 * mejoras). Todo es del autor: una nota ajena responde 404 (ni siquiera se
 * confirma que exista). Cambiar el texto deja la versión anterior en el
 * historial, que también ve solo el autor.
 */
@Injectable()
export class NotasPersonalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly revisiones: RevisionesService,
    private readonly tareas: TareasService,
  ) {}

  async listar(autorId: string, filtros: ListarNotasPersonalesQuery) {
    const q = filtros.q?.trim();
    // La lista vive en JSON: los ítems que contienen el texto se buscan con SQL sobre cada elemento.
    const conItemCoincidente = q
      ? (
          await this.prisma.$queryRaw<{ id: string }[]>`
            SELECT id FROM notas_personales
            WHERE autor_id = ${autorId}::uuid AND jsonb_typeof(items) = 'array'
              AND EXISTS (SELECT 1 FROM jsonb_array_elements(items) e WHERE e->>'texto' ILIKE ${'%' + q + '%'})`
        ).map((r) => r.id)
      : [];
    return this.prisma.notaPersonal.findMany({
      where: {
        autorId,
        archivadaAt: filtros.archivadas === 'true' ? { not: null } : null,
        contactoId: filtros.contactoId,
        propiedadId: filtros.propiedadId,
        ...(q
          ? {
              OR: [
                { titulo: { contains: q, mode: 'insensitive' as const } },
                { contenido: { contains: q, mode: 'insensitive' as const } },
                { id: { in: conItemCoincidente } },
              ],
            }
          : {}),
      },
      select: SELECT_NOTA,
      orderBy: [{ fijadaAt: { sort: 'desc', nulls: 'last' } }, { updatedAt: 'desc' }],
    });
  }

  async crear(autorId: string, dto: CrearNotaPersonalDto) {
    const items = dto.items ? normalizarItems(dto.items) : null;
    const titulo = dto.titulo?.trim() || null;
    const contenido = dto.contenido?.trim() || null;
    if (!titulo && !contenido && !items?.length) throw new BadRequestException('La nota está vacía.');
    await this.validarVinculos(dto.contactoId, dto.propiedadId);
    return this.prisma.notaPersonal.create({
      data: {
        autorId,
        titulo,
        contenido: items ? null : contenido,
        items: items ? comoJson(items) : Prisma.DbNull,
        color: dto.color ?? null,
        fijadaAt: dto.fijada ? new Date() : null,
        contactoId: dto.contactoId,
        propiedadId: dto.propiedadId,
      },
      select: SELECT_NOTA,
    });
  }

  async actualizar(autorId: string, id: string, dto: ActualizarNotaPersonalDto) {
    const actual = await this.propia(autorId, id);
    const itemsAntes = leerItems(actual.items);
    const itemsDespues = dto.items === undefined ? undefined : dto.items === null ? null : normalizarItems(dto.items);
    const titulo = dto.titulo === undefined ? undefined : dto.titulo?.trim() || null;
    const contenido = dto.contenido === undefined ? undefined : dto.contenido?.trim() || null;
    if (dto.contactoId || dto.propiedadId) await this.validarVinculos(dto.contactoId ?? undefined, dto.propiedadId ?? undefined);

    // Versiones: solo cuando cambia el texto (título, contenido o el texto de los ítems).
    const cambios: CambioDeCampo[] = [];
    if (titulo !== undefined && titulo !== actual.titulo) cambios.push({ campo: 'titulo', valorAnterior: actual.titulo });
    if (contenido !== undefined && contenido !== actual.contenido) cambios.push({ campo: 'contenido', valorAnterior: actual.contenido });
    if (itemsDespues !== undefined && cambioTextoDeItems(itemsAntes, itemsDespues)) {
      cambios.push({ campo: 'items', valorAnterior: itemsComoTexto(itemsAntes) });
    }

    return this.prisma.$transaction(async (tx) => {
      await this.revisiones.registrar(tx, { tipo: TipoEntidadRevisada.NOTA_PERSONAL, id }, cambios, autorId);
      return tx.notaPersonal.update({
        where: { id },
        data: {
          titulo,
          contenido,
          items: itemsDespues === undefined ? undefined : itemsDespues === null ? Prisma.DbNull : comoJson(itemsDespues),
          color: dto.color === undefined ? undefined : dto.color,
          fijadaAt: dto.fijada === undefined ? undefined : dto.fijada ? (actual.fijadaAt ?? new Date()) : null,
          archivadaAt: dto.archivada === undefined ? undefined : dto.archivada ? (actual.archivadaAt ?? new Date()) : null,
          contactoId: dto.contactoId,
          propiedadId: dto.propiedadId,
          editadaAt: cambios.length ? new Date() : undefined,
        },
        select: SELECT_NOTA,
      });
    });
  }

  /** Borrar de verdad: es una nota privada del usuario (a diferencia de la bitácora o las interacciones). */
  async eliminar(autorId: string, id: string) {
    await this.propia(autorId, id);
    await this.prisma.$transaction([
      this.prisma.revisionTexto.deleteMany({ where: { entidadTipo: TipoEntidadRevisada.NOTA_PERSONAL, entidadId: id } }),
      this.prisma.notaPersonal.delete({ where: { id } }),
    ]);
  }

  async versiones(autorId: string, id: string) {
    await this.propia(autorId, id);
    return this.revisiones.listar(TipoEntidadRevisada.NOTA_PERSONAL, id);
  }

  /**
   * Convierte la nota en Tarea(s) propias (asignadas al autor). Sin
   * `indices`: una Tarea con la nota entera. Con `indices` (en una lista):
   * una Tarea por ítem elegido, y esos ítems quedan tildados en la nota.
   */
  async convertirEnTarea(autor: { id: string; roles: string[] }, id: string, indices?: number[]) {
    const nota = await this.propia(autor.id, id);
    const items = leerItems(nota.items);
    const comun = { asignadoAId: autor.id, contactoId: nota.contactoId ?? undefined, propiedadId: nota.propiedadId ?? undefined };

    if (indices?.length) {
      if (!items) throw new BadRequestException('Solo una lista se convierte ítem por ítem.');
      const elegidos = [...new Set(indices)].filter((i) => i >= 0 && i < items.length);
      if (elegidos.length === 0) throw new BadRequestException('Ningún ítem válido para convertir.');
      const tareas = [];
      for (const i of elegidos) {
        tareas.push(await this.tareas.crear({ titulo: items[i]!.texto.slice(0, 200), ...comun }, autor));
      }
      const tildados: ItemNota[] = items.map((item, i) => (elegidos.includes(i) ? { ...item, hecho: true } : item));
      await this.prisma.notaPersonal.update({ where: { id }, data: { items: comoJson(tildados) } });
      this.registrarConversion(autor.id, id, tareas.length);
      return { tareas: tareas.map((t) => ({ id: t.id, titulo: t.titulo })) };
    }

    const tarea = await this.tareas.crear(
      { titulo: tituloDeTarea({ titulo: nota.titulo, contenido: nota.contenido, items }), descripcion: descripcionDeTarea({ contenido: nota.contenido, items }), ...comun },
      autor,
    );
    this.registrarConversion(autor.id, id, 1);
    return { tareas: [{ id: tarea.id, titulo: tarea.titulo }] };
  }

  private registrarConversion(autorId: string, notaId: string, cantidad: number) {
    this.audit.record({
      actorId: autorId,
      actorType: 'user',
      action: 'nota_personal.convertida_en_tarea',
      entityType: 'NotaPersonal',
      entityId: notaId,
      after: { tareas: cantidad },
      occurredAt: new Date(),
    });
  }

  /** La nota del autor; si no es suya, 404 (no se confirma que exista). */
  private async propia(autorId: string, id: string) {
    const nota = await this.prisma.notaPersonal.findUnique({ where: { id } });
    if (!nota || nota.autorId !== autorId) throw new NotFoundException(`Nota ${id} no existe.`);
    return nota;
  }

  private async validarVinculos(contactoId?: string, propiedadId?: string) {
    if (contactoId && !(await this.prisma.contacto.findUnique({ where: { id: contactoId }, select: { id: true } }))) {
      throw new BadRequestException('El contacto elegido no existe.');
    }
    if (propiedadId) {
      const propiedad = await this.prisma.propiedad.findUnique({ where: { id: propiedadId }, select: { deletedAt: true } });
      if (!propiedad || propiedad.deletedAt) throw new BadRequestException('La propiedad elegida no existe.');
    }
  }
}

/** Los ítems son JSON plano (texto y casilla): se guardan tal cual en la columna `items`. */
function comoJson(items: ItemNota[]): Prisma.InputJsonValue {
  return items as unknown as Prisma.InputJsonValue;
}

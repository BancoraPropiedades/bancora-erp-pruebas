import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { plantillaSlidesSchema } from '../domain/slide-blueprint';
import type { CrearPlantillaPresentacionDto } from '../infrastructure/dto/crear-plantilla-presentacion.dto';

/**
 * CRUD de PlantillaPresentacion. Sin `PATCH`: una plantilla que ya generó
 * Presentaciones no se edita (rompería la correspondencia 1 a 1 entre su
 * blueprint y el `contenidoIa` ya guardado en cada una) — se desactiva y
 * se crea una nueva, mismo criterio que "sin UPDATE, solo corrección" que
 * ya usa Financiero.
 */
@Injectable()
export class PlantillasPresentacionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  listar() {
    return this.prisma.plantillaPresentacion.findMany({
      where: { activa: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async obtener(id: string) {
    const plantilla = await this.prisma.plantillaPresentacion.findUnique({ where: { id } });
    if (!plantilla) throw new NotFoundException(`Plantilla de presentación ${id} no existe.`);
    return plantilla;
  }

  async crear(dto: CrearPlantillaPresentacionDto, actorId: string) {
    const slides = plantillaSlidesSchema.parse(dto.slides);

    const plantilla = await this.prisma.plantillaPresentacion.create({
      data: {
        nombre: dto.nombre,
        descripcion: dto.descripcion,
        colorPrimario: dto.colorPrimario,
        colorSecundario: dto.colorSecundario,
        colorAcento: dto.colorAcento,
        fuenteTitulo: dto.fuenteTitulo,
        fuenteTexto: dto.fuenteTexto,
        slides,
        createdBy: actorId,
      },
    });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'plantilla_presentacion.creada',
      entityType: 'PlantillaPresentacion',
      entityId: plantilla.id,
      after: { nombre: dto.nombre, cantidadSlides: slides.length },
      occurredAt: new Date(),
    });
    return plantilla;
  }

  async desactivar(id: string, actorId: string) {
    await this.obtener(id);
    const plantilla = await this.prisma.plantillaPresentacion.update({ where: { id }, data: { activa: false } });

    this.audit.record({
      actorId,
      actorType: 'user',
      action: 'plantilla_presentacion.desactivada',
      entityType: 'PlantillaPresentacion',
      entityId: id,
      after: { activa: false },
      occurredAt: new Date(),
    });
    return plantilla;
  }
}

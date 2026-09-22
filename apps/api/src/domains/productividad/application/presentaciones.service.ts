import { BadGatewayException, BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoPresentacion } from '@prisma/client';
import { AnthropicService } from '@infrastructure/anthropic/anthropic.service';
import { AuditService } from '@infrastructure/audit/audit.service';
import { PptxRendererService } from '@infrastructure/pptx/pptx-renderer.service';
import { PrismaService } from '@infrastructure/persistence/prisma.service';
import { STORAGE_SERVICE, type StorageService } from '@infrastructure/storage/storage.service.interface';
import { type ContenidoIa, type SlideBlueprint, contenidoIaSchema, plantillaSlidesSchema } from '../domain/slide-blueprint';
import type { GenerarPresentacionDto } from '../infrastructure/dto/generar-presentacion.dto';
import { PlantillasPresentacionService } from './plantillas-presentacion.service';

const CONTENT_TYPE_PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

/**
 * Caso de uso central del motor de presentaciones: `generar()` hace, en
 * un solo request-response (sin cola — el volumen esperado no lo
 * justifica todavía), las tres etapas: (1) la IA redacta el contenido a
 * partir de la idea del usuario y el blueprint de la plantilla, (2)
 * `PptxRendererService` arma el .pptx real, (3) el archivo se sube al
 * storage S3/MinIO ya existente. Si cualquier etapa falla, la
 * Presentacion queda en `ERROR` con el motivo — nunca se pierde el
 * registro de que alguien lo intentó.
 */
@Injectable()
export class PresentacionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plantillas: PlantillasPresentacionService,
    private readonly anthropic: AnthropicService,
    private readonly pptx: PptxRendererService,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  listar() {
    return this.prisma.presentacion.findMany({
      include: { plantilla: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async obtener(id: string) {
    const presentacion = await this.prisma.presentacion.findUnique({ where: { id }, include: { plantilla: true } });
    if (!presentacion) throw new NotFoundException(`Presentación ${id} no existe.`);
    return presentacion;
  }

  async generar(dto: GenerarPresentacionDto, actorId: string) {
    const plantilla = await this.plantillas.obtener(dto.plantillaId);
    const blueprint = plantillaSlidesSchema.parse(plantilla.slides);

    const presentacion = await this.prisma.presentacion.create({
      data: {
        plantillaId: plantilla.id,
        titulo: dto.titulo,
        idea: dto.idea,
        estado: EstadoPresentacion.GENERANDO,
        createdBy: actorId,
      },
    });

    try {
      const contenido = await this.generarContenido(dto.titulo, dto.idea, blueprint);

      const buffer = await this.pptx.renderizar({
        tema: {
          colorPrimario: plantilla.colorPrimario,
          colorSecundario: plantilla.colorSecundario,
          colorAcento: plantilla.colorAcento,
          fuenteTitulo: plantilla.fuenteTitulo,
          fuenteTexto: plantilla.fuenteTexto,
        },
        // `generarContenido` ya validó que ambos arrays tienen la misma
        // longitud — el `for` explícito (en vez de `.map` + acceso por
        // índice) evita que TS vea `contenido.slides[indice]` como
        // posiblemente `undefined`.
        slides: blueprint.map((slideBlueprint, indice) => {
          const slideContenido = contenido.slides[indice];
          if (!slideContenido) throw new BadGatewayException('La IA devolvió menos diapositivas de las esperadas.');
          return { blueprint: slideBlueprint, contenido: slideContenido };
        }),
      });

      const archivoKey = `presentaciones/${presentacion.id}.pptx`;
      await this.storage.upload({ key: archivoKey, body: buffer, contentType: CONTENT_TYPE_PPTX });

      const lista = await this.prisma.presentacion.update({
        where: { id: presentacion.id },
        data: { estado: EstadoPresentacion.LISTA, contenidoIa: contenido, archivoKey },
        include: { plantilla: true },
      });

      this.audit.record({
        actorId,
        actorType: 'user',
        action: 'presentacion.generada',
        entityType: 'Presentacion',
        entityId: presentacion.id,
        after: { plantillaId: plantilla.id, titulo: dto.titulo },
        occurredAt: new Date(),
      });
      return lista;
    } catch (error) {
      const errorMensaje = error instanceof Error ? error.message : 'Error desconocido generando la presentación.';
      await this.prisma.presentacion.update({
        where: { id: presentacion.id },
        data: { estado: EstadoPresentacion.ERROR, errorMensaje },
      });
      throw error;
    }
  }

  async obtenerUrlDescarga(id: string): Promise<string> {
    const presentacion = await this.obtener(id);
    if (presentacion.estado !== EstadoPresentacion.LISTA || !presentacion.archivoKey) {
      throw new BadRequestException('Esta presentación todavía no está lista para descargar.');
    }
    return this.storage.getSignedDownloadUrl(presentacion.archivoKey);
  }

  private async generarContenido(titulo: string, idea: string, blueprint: SlideBlueprint[]): Promise<ContenidoIa> {
    const ordenSlides = blueprint.map((slide, indice) => `${indice + 1}. ${slide.tipo} — "${slide.etiqueta}"`).join('\n');

    const system = [
      'Sos un redactor experto en presentaciones comerciales para una inmobiliaria.',
      'Devolvés ÚNICAMENTE un objeto JSON válido, sin texto adicional antes o después, sin bloques de código markdown.',
      'El JSON tiene exactamente esta forma:',
      '{ "titulo": string, "slides": [ { "titulo": string, "bullets": string[] }, ... ] }',
      `El array "slides" debe tener EXACTAMENTE ${blueprint.length} elementos, en este orden (tipo de diapositiva — etiqueta de la plantilla):`,
      ordenSlides,
      'Cada "bullets" tiene entre 2 y 5 frases cortas, concretas y sin relleno — nada de frases genéricas de marketing vacías.',
      'La diapositiva de portada normalmente no necesita bullets, solo un título potente; para esa podés omitir "bullets" o dejarlo vacío.',
    ].join('\n');

    const prompt = `Título de la presentación: "${titulo}"\n\nIdea/contenido a desarrollar:\n${idea}`;

    const json = await this.anthropic.generarJson({ system, prompt, maxTokens: 2048 });
    const parsed = contenidoIaSchema.safeParse(json);
    if (!parsed.success || parsed.data.slides.length !== blueprint.length) {
      throw new BadGatewayException('La IA no devolvió un contenido válido para esta plantilla. Intentá de nuevo.');
    }
    return parsed.data;
  }
}

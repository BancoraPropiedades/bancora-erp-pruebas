import { Injectable } from '@nestjs/common';
import PptxGenJS from 'pptxgenjs';
import type { SlideBlueprint, SlideContenido } from '@domains/productividad/domain/slide-blueprint';

export interface TemaPresentacion {
  colorPrimario: string;
  colorSecundario: string;
  colorAcento: string;
  fuenteTitulo: string;
  fuenteTexto: string;
}

/** 16:9, ancho estándar de PowerPoint/Google Slides modernos — no hay pedido de otro formato. */
const ANCHO_PULGADAS = 13.33;
const ALTO_PULGADAS = 7.5;

function sinNumeral(colorHex: string): string {
  return colorHex.replace('#', '').toUpperCase();
}

/**
 * Renderiza un .pptx real a partir del tema visual de una
 * `PlantillaPresentacion` y el contenido que la IA redactó
 * (`ContenidoIa`, ya validado 1 a 1 contra el blueprint por
 * `PresentacionesService` antes de llegar acá). Esta clase no sabe nada
 * de Prisma ni de la IA — solo dibuja diapositivas.
 */
@Injectable()
export class PptxRendererService {
  async renderizar(params: { tema: TemaPresentacion; slides: { blueprint: SlideBlueprint; contenido: SlideContenido }[] }): Promise<Buffer> {
    const pptx = new PptxGenJS();
    pptx.defineLayout({ name: 'BANCORA_16_9', width: ANCHO_PULGADAS, height: ALTO_PULGADAS });
    pptx.layout = 'BANCORA_16_9';

    const { tema } = params;
    const primario = sinNumeral(tema.colorPrimario);
    const secundario = sinNumeral(tema.colorSecundario);
    const acento = sinNumeral(tema.colorAcento);

    for (const { blueprint, contenido } of params.slides) {
      const slide = pptx.addSlide();

      if (blueprint.tipo === 'portada' || blueprint.tipo === 'cierre') {
        slide.background = { color: primario };
        slide.addText(contenido.titulo, {
          x: 0.9,
          y: blueprint.tipo === 'portada' ? 2.9 : 3.3,
          w: ANCHO_PULGADAS - 1.8,
          h: 1.6,
          fontFace: tema.fuenteTitulo,
          fontSize: blueprint.tipo === 'portada' ? 40 : 32,
          bold: true,
          color: secundario,
          align: blueprint.tipo === 'cierre' ? 'center' : 'left',
        });
        if (contenido.cuerpo) {
          slide.addText(contenido.cuerpo, {
            x: 0.9,
            y: blueprint.tipo === 'portada' ? 4.5 : 4.2,
            w: ANCHO_PULGADAS - 1.8,
            h: 0.9,
            fontFace: tema.fuenteTexto,
            fontSize: 18,
            color: secundario,
            align: blueprint.tipo === 'cierre' ? 'center' : 'left',
          });
        }
        slide.addShape(pptx.ShapeType.rect, { x: 0, y: ALTO_PULGADAS - 0.15, w: ANCHO_PULGADAS, h: 0.15, fill: { color: acento } });
        continue;
      }

      // 'contenido' | 'imagen_texto' — mismo layout de texto; la variante
      // con imagen queda para cuando haya subida de imágenes (fuera de
      // alcance de esta primera versión, ver conversación con el usuario).
      slide.background = { color: 'FFFFFF' };
      slide.addText(contenido.titulo, {
        x: 0.6,
        y: 0.5,
        w: ANCHO_PULGADAS - 1.2,
        h: 0.9,
        fontFace: tema.fuenteTitulo,
        fontSize: 28,
        bold: true,
        color: primario,
      });

      if (contenido.bullets && contenido.bullets.length > 0) {
        slide.addText(
          contenido.bullets.map((texto) => ({ text: texto, options: { bullet: { code: '2022' }, breakLine: true, paraSpaceAfter: 12 } })),
          { x: 0.6, y: 1.6, w: ANCHO_PULGADAS - 1.2, h: ALTO_PULGADAS - 2.1, fontFace: tema.fuenteTexto, fontSize: 18, color: '333333' },
        );
      } else if (contenido.cuerpo) {
        slide.addText(contenido.cuerpo, {
          x: 0.6,
          y: 1.6,
          w: ANCHO_PULGADAS - 1.2,
          h: ALTO_PULGADAS - 2.1,
          fontFace: tema.fuenteTexto,
          fontSize: 18,
          color: '333333',
        });
      }

      slide.addShape(pptx.ShapeType.rect, { x: 0, y: ALTO_PULGADAS - 0.15, w: ANCHO_PULGADAS, h: 0.15, fill: { color: acento } });
    }

    return (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;
  }
}

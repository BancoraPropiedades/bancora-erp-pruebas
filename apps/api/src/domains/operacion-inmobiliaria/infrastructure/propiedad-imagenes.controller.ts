import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { MAX_BYTES_IMAGEN, PropiedadImagenesService } from '../application/propiedad-imagenes.service';
import { ReordenarImagenesDto, SubirImagenDto } from './dto/propiedad-imagen.dto';

/**
 * Galería de fotos de una Propiedad (2026-10-01). Requiere sesión en todo,
 * incluida la descarga de cada foto: no hay links públicos.
 */
@Controller('propiedades/:propiedadId/imagenes')
export class PropiedadImagenesController {
  constructor(private readonly imagenes: PropiedadImagenesService) {}

  @Get()
  listar(@Param('propiedadId', ParseUUIDPipe) propiedadId: string) {
    return this.imagenes.listar(propiedadId);
  }

  /** multipart/form-data: `archivo` (la foto) + `ancho`/`alto` opcionales. */
  @Post()
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: MAX_BYTES_IMAGEN, files: 1 } }))
  subir(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @UploadedFile() archivo: Express.Multer.File | undefined,
    @Body() medidas: SubirImagenDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.imagenes.subir(propiedadId, archivo, medidas, actorId);
  }

  /** `?tamano=miniatura`: versión chica para el listado (2026-10-28). */
  @Get(':imagenId/archivo')
  async archivo(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Param('imagenId', ParseUUIDPipe) imagenId: string,
    @Res() res: Response,
    @Query('tamano') tamano?: string,
  ) {
    const miniatura = tamano === 'miniatura' ? await this.imagenes.miniatura(propiedadId, imagenId) : null;
    if (miniatura) {
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
      res.end(miniatura);
      return;
    }
    const { body, contentType, sizeBytes } = await this.imagenes.archivo(propiedadId, imagenId);
    res.setHeader('Content-Type', contentType ?? 'application/octet-stream');
    if (sizeBytes !== undefined) res.setHeader('Content-Length', String(sizeBytes));
    // Cada foto tiene una clave única que nunca se reescribe: se puede cachear
    // para siempre, pero solo en el navegador de quien tiene sesión.
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
    // Helmet pone `same-origin`; en desarrollo la web (:3000) y la API (:3001)
    // son orígenes distintos del mismo sitio. En producción todo pasa por el
    // proxy de Vercel, que ya es el mismo origen.
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    body.pipe(res);
  }

  /** Orden completo de las fotos; la primera queda como portada. */
  @Patch('orden')
  reordenar(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Body() dto: ReordenarImagenesDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.imagenes.reordenar(propiedadId, dto.ids, actorId);
  }

  @Delete(':imagenId')
  @HttpCode(HttpStatus.NO_CONTENT)
  eliminar(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Param('imagenId', ParseUUIDPipe) imagenId: string,
    @CurrentUserId() actorId: string,
  ) {
    return this.imagenes.eliminar(propiedadId, imagenId, actorId);
  }
}

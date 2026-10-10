import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { MAX_BYTES_DOCUMENTO, PropiedadDocumentosService } from '../application/propiedad-documentos.service';
import { SubirDocumentoDto } from './dto/propiedad-documento.dto';

/**
 * Documentos de una Propiedad (2026-10-10). Requiere sesión en todo,
 * incluida la descarga: no hay links públicos. Borrar: solo administrador.
 */
@Controller('propiedades/:propiedadId/documentos')
export class PropiedadDocumentosController {
  constructor(private readonly documentos: PropiedadDocumentosService) {}

  @Get()
  listar(@Param('propiedadId', ParseUUIDPipe) propiedadId: string) {
    return this.documentos.listar(propiedadId);
  }

  /** multipart/form-data: `archivo` + `categoria` y `descripcion` opcionales. */
  @Post()
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: MAX_BYTES_DOCUMENTO, files: 1 } }))
  subir(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @UploadedFile() archivo: Express.Multer.File | undefined,
    @Body() dto: SubirDocumentoDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.documentos.subir(propiedadId, archivo, dto, actorId);
  }

  @Get(':documentoId/archivo')
  async archivo(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Param('documentoId', ParseUUIDPipe) documentoId: string,
    @Res() res: Response,
  ) {
    const { body, contentType, sizeBytes, nombre } = await this.documentos.archivo(propiedadId, documentoId);
    res.setHeader('Content-Type', contentType ?? 'application/octet-stream');
    if (sizeBytes !== undefined) res.setHeader('Content-Length', String(sizeBytes));
    // `inline`: un PDF o una imagen se abren en el navegador; Word/Excel se descargan igual.
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(nombre)}`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Ver el controller de imágenes: en desarrollo web y API son orígenes distintos del mismo sitio.
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    body.pipe(res);
  }

  @Delete(':documentoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(AccessRole.ADMINISTRADOR)
  eliminar(
    @Param('propiedadId', ParseUUIDPipe) propiedadId: string,
    @Param('documentoId', ParseUUIDPipe) documentoId: string,
    @CurrentUserId() actorId: string,
  ) {
    return this.documentos.eliminar(propiedadId, documentoId, actorId);
  }
}

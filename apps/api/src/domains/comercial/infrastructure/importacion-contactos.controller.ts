import { BadRequestException, Controller, HttpCode, HttpStatus, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { ImportacionContactosService } from '../application/importacion-contactos.service';

/** Un CSV de contactos pesa decenas de KB; 2 MB alcanza para miles de filas. */
const MAX_BYTES_CSV = 2 * 1024 * 1024;

function contenidoCsv(archivo: Express.Multer.File | undefined): string {
  if (!archivo) throw new BadRequestException('Elegí un archivo CSV.');
  if (!/\.(csv|txt)$/i.test(archivo.originalname)) throw new BadRequestException('El archivo tiene que ser .csv (en Excel: Guardar como → CSV).');
  return archivo.buffer.toString('utf-8');
}

/**
 * Importación de Contactos desde un CSV (2026-11-12): primero se
 * previsualiza, después se confirma con el mismo archivo. Solo
 * administradores: crea contactos en bloque.
 */
@Controller('contactos/importacion')
@Roles(AccessRole.ADMINISTRADOR)
export class ImportacionContactosController {
  constructor(private readonly importacion: ImportacionContactosService) {}

  @Post('previsualizar')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: MAX_BYTES_CSV, files: 1 } }))
  previsualizar(@UploadedFile() archivo: Express.Multer.File | undefined) {
    return this.importacion.previsualizar(contenidoCsv(archivo));
  }

  @Post('confirmar')
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: MAX_BYTES_CSV, files: 1 } }))
  confirmar(@UploadedFile() archivo: Express.Multer.File | undefined, @CurrentUserId() actorId: string) {
    return this.importacion.confirmar(contenidoCsv(archivo), archivo!.originalname, actorId);
  }
}

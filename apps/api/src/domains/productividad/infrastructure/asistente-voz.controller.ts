import { Body, Controller, HttpCode, HttpStatus, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AsistenteVozService } from '../application/asistente-voz.service';

/** Dos minutos de WAV mono a 16 kHz pesan ~3,8 MB; con margen. */
const MAX_BYTES_AUDIO = 6 * 1024 * 1024;

/**
 * Asistente por voz de Mis notas (2026-11-17): recibe un audio (`audio`,
 * multipart) o un texto (`texto`) y devuelve lo que propone registrar. No
 * guarda nada.
 */
@Controller('asistente')
export class AsistenteVozController {
  constructor(private readonly asistente: AsistenteVozService) {}

  @Post('interpretar')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('audio', { limits: { fileSize: MAX_BYTES_AUDIO, files: 1 } }))
  interpretar(
    @UploadedFile() audio: Express.Multer.File | undefined,
    @Body('texto') texto: string | undefined,
    @CurrentUserId() usuarioId: string,
  ) {
    return this.asistente.interpretar(
      { audio: audio ? { mimeType: audio.mimetype, datos: audio.buffer } : undefined, texto: typeof texto === 'string' ? texto : undefined },
      usuarioId,
    );
  }
}

import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { NotificacionesService } from '../application/notificaciones.service';

/** La campana del encabezado (2026-11-17): siempre las del usuario de la sesión. */
@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly notificaciones: NotificacionesService) {}

  @Get()
  listar(@CurrentUserId() usuarioId: string) {
    return this.notificaciones.listar(usuarioId);
  }

  @Post('vistas')
  @HttpCode(HttpStatus.OK)
  marcarVistas(@CurrentUserId() usuarioId: string) {
    return this.notificaciones.marcarVistas(usuarioId);
  }
}

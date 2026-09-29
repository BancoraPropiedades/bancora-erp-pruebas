import { Controller, Get, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { ConversacionesService } from '../application/conversaciones.service';

/**
 * Contenido real de mensajes con clientes (`00_6_DATA_PHILOSOPHY.md` §21.5:
 * mismo nivel de protección que la información financiera). Requiere
 * sesión real desde 2026-09-24 (antes era `@Public()`, deuda de seguridad
 * saldada) y toda lectura de una conversación o sus mensajes se audita
 * con el Usuario que la hizo.
 */
@Controller('conversaciones')
export class ConversacionesController {
  constructor(private readonly conversaciones: ConversacionesService) {}

  @Get()
  listarPorContacto(@Query('contactoId') contactoId: string) {
    return this.conversaciones.listarPorContacto(contactoId);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.conversaciones.obtener(id, actorId);
  }

  @Get(':id/mensajes')
  listarMensajes(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.conversaciones.listarMensajes(id, actorId);
  }
}

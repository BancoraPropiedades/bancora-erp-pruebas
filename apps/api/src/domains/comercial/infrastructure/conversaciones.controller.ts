import { Controller, Get, Param, Query } from '@nestjs/common';
import { OptionalActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { ConversacionesService } from '../application/conversaciones.service';

/** Público en esta etapa (temporal, sin login real todavía). Solo lectura — ver nota en `ConversacionesService`. */
@Controller('conversaciones')
@Public()
export class ConversacionesController {
  constructor(private readonly conversaciones: ConversacionesService) {}

  @Get()
  listarPorContacto(@Query('contactoId') contactoId: string) {
    return this.conversaciones.listarPorContacto(contactoId);
  }

  @Get(':id')
  obtener(@Param('id') id: string, @OptionalActorId() actorId?: string) {
    return this.conversaciones.obtener(id, actorId);
  }

  @Get(':id/mensajes')
  listarMensajes(@Param('id') id: string, @OptionalActorId() actorId?: string) {
    return this.conversaciones.listarMensajes(id, actorId);
  }
}

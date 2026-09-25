import { Controller, Get, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { OptionalCurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { ConversacionesService } from '../application/conversaciones.service';

/**
 * ⚠️ DEUDA DE SEGURIDAD PRIORITARIA — no debería seguir público antes de
 * deployment. Estos tres endpoints exponen contenido real de mensajes con
 * clientes; `00_6_DATA_PHILOSOPHY.md` §21.5 exige explícitamente el mismo
 * nivel de protección de acceso que la información financiera, y hoy
 * cualquiera puede leerlos sin sesión. Sigue `@Public()` únicamente porque
 * no hay todavía una política de roles definida para este dominio (no se
 * inventa una — ver matriz de endpoints del informe de auth-mvp,
 * hardening) y no porque sea deliberadamente público como sí lo es, por
 * ejemplo, `catalogos` o `health`. El actor es opcional porque el
 * endpoint sigue siendo público: mientras no haya sesión,
 * `@OptionalCurrentUserId()` devuelve `undefined` y la lectura no se
 * audita — ver nota en `ConversacionesService`.
 */
@Controller('conversaciones')
@Public()
export class ConversacionesController {
  constructor(private readonly conversaciones: ConversacionesService) {}

  @Get()
  listarPorContacto(@Query('contactoId') contactoId: string) {
    return this.conversaciones.listarPorContacto(contactoId);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string, @OptionalCurrentUserId() actorId?: string) {
    return this.conversaciones.obtener(id, actorId);
  }

  @Get(':id/mensajes')
  listarMensajes(
    @Param('id', ParseUUIDPipe) id: string,
    @OptionalCurrentUserId() actorId?: string,
  ) {
    return this.conversaciones.listarMensajes(id, actorId);
  }
}

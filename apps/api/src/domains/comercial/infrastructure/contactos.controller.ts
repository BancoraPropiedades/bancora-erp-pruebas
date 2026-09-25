import { Body, Controller, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { ContactosService } from '../application/contactos.service';
import { ActualizarContactoDto } from './dto/actualizar-contacto.dto';
import { CrearContactoDto } from './dto/crear-contacto.dto';

/**
 * Requiere sesión real (feat/auth-mvp) salvo las lecturas, marcadas
 * `@Public()` explícitamente método por método — sin `@Roles(...)`
 * todavía: no hay una política de negocio definida para este dominio más
 * allá de "estar autenticado" (ver matriz de endpoints del informe).
 */
@Controller('contactos')
export class ContactosController {
  constructor(private readonly contactos: ContactosService) {}

  @Get()
  @Public()
  listar(@Query('q') q?: string) {
    return this.contactos.listar(q);
  }

  @Get(':id')
  @Public()
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.contactos.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearContactoDto, @CurrentUserId() actorId: string) {
    return this.contactos.crear(dto, actorId);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarContactoDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.contactos.actualizar(id, dto, actorId);
  }

  @Post(':id/resumen-ia')
  generarResumenIa(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.contactos.generarResumenIa(id, actorId);
  }
}

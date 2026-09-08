import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { ContactosService } from '../application/contactos.service';
import { ActualizarContactoDto } from './dto/actualizar-contacto.dto';
import { CrearContactoDto } from './dto/crear-contacto.dto';

/** Público en esta etapa (temporal, sin login real todavía — mismo motivo que en Plataforma/CatalogosController). */
@Controller('contactos')
@Public()
export class ContactosController {
  constructor(private readonly contactos: ContactosService) {}

  @Get()
  listar(@Query('q') q?: string) {
    return this.contactos.listar(q);
  }

  @Get(':id')
  obtener(@Param('id') id: string) {
    return this.contactos.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearContactoDto, @ActorId() actorId: string) {
    return this.contactos.crear(dto, actorId);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarContactoDto, @ActorId() actorId: string) {
    return this.contactos.actualizar(id, dto, actorId);
  }
}

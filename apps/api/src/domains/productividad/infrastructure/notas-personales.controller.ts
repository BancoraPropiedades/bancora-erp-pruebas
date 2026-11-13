import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@infrastructure/auth/current-user.decorator';
import type { AuthenticatedUser } from '@infrastructure/auth/types';
import { NotasPersonalesService } from '../application/notas-personales.service';
import {
  ActualizarNotaPersonalDto,
  ConvertirNotaEnTareaDto,
  CrearNotaPersonalDto,
  ListarNotasPersonalesQuery,
} from './dto/nota-personal.dto';

/** Notas personales (2026-11-12): cada endpoint opera solo sobre las notas del usuario de la sesión. */
@Controller('notas-personales')
export class NotasPersonalesController {
  constructor(private readonly notas: NotasPersonalesService) {}

  @Get()
  listar(@Query() filtros: ListarNotasPersonalesQuery, @CurrentUser() actor: AuthenticatedUser) {
    return this.notas.listar(actor.sub, filtros);
  }

  @Post()
  crear(@Body() dto: CrearNotaPersonalDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.notas.crear(actor.sub, dto);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarNotaPersonalDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.notas.actualizar(actor.sub, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  eliminar(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.notas.eliminar(actor.sub, id);
  }

  @Get(':id/versiones')
  versiones(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.notas.versiones(actor.sub, id);
  }

  @Post(':id/convertir-en-tarea')
  convertir(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ConvertirNotaEnTareaDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.notas.convertirEnTarea({ id: actor.sub, roles: actor.roles }, id, dto.indices);
  }
}

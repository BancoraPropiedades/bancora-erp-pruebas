import { Body, Controller, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { ContactosService } from '../application/contactos.service';
import { ActualizarContactoDto } from './dto/actualizar-contacto.dto';
import { CrearContactoDto } from './dto/crear-contacto.dto';
import { ListarContactosQuery } from './dto/listar-contactos.query';

/**
 * Requiere sesión real en todos los métodos, lecturas incluidas (2026-09-24:
 * antes las lecturas eran `@Public()` y exponían datos de clientes sin
 * login; las pantallas que leen desde el servidor ahora reenvían la
 * cookie de sesión) — sin `@Roles(...)` todavía: no hay una política de
 * negocio definida más allá de "estar autenticado".
 */
@Controller('contactos')
export class ContactosController {
  constructor(private readonly contactos: ContactosService) {}

  @Get()
  listar(@Query() filtros: ListarContactosQuery) {
    return this.contactos.listar(filtros);
  }

  /** Declarado antes de `:id` para que "total" no se interprete como un id. */
  @Get('total')
  contar(@Query() filtros: ListarContactosQuery) {
    return this.contactos.contar(filtros);
  }

  @Get(':id')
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

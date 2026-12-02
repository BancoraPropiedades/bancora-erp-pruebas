import { Body, Controller, Delete, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { AlquileresService } from '../application/alquileres.service';
import { ContratosService } from '../application/contratos.service';
import { ActivarAlquilerDto } from './dto/activar-alquiler.dto';
import { CrearContratoDto } from './dto/crear-contrato.dto';
import { EditarContratoDto } from './dto/editar-contrato.dto';

/**
 * Requiere sesión real en todos los métodos, lecturas incluidas (2026-09-24:
 * antes las lecturas eran `@Public()` y exponían datos de clientes sin
 * login; las pantallas que leen desde el servidor ahora reenvían la
 * cookie de sesión) — sin `@Roles(...)` todavía: no hay una política de
 * negocio definida más allá de "estar autenticado".
 */
@Controller('contratos')
export class ContratosController {
  constructor(
    private readonly contratos: ContratosService,
    private readonly alquileres: AlquileresService,
  ) {}

  @Get()
  listarPorPropiedad(@Query('propiedadId') propiedadId: string) {
    return this.contratos.listarPorPropiedad(propiedadId);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.contratos.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearContratoDto, @CurrentUserId() actorId: string) {
    return this.contratos.crear(dto, actorId);
  }

  /** Editar fechas, depósito, comisión o partes (2026-12-02). */
  @Patch(':id')
  editar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditarContratoDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.contratos.editar(id, dto, actorId);
  }

  @Get(':id/alquiler')
  obtenerAlquiler(@Param('id', ParseUUIDPipe) id: string) {
    return this.alquileres.obtenerPorContrato(id);
  }

  @Post(':id/alquiler')
  activarAlquiler(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActivarAlquilerDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.alquileres.activar(id, dto, actorId);
  }

  /** Eliminar un alquiler de prueba o cargado por error (solo administradores; sin cobros). */
  @Delete(':id/alquiler')
  @Roles(AccessRole.ADMINISTRADOR)
  eliminarAlquiler(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.alquileres.eliminar(id, actorId);
  }
}

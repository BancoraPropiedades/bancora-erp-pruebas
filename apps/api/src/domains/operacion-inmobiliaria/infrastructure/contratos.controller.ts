import { Body, Controller, Get, Param, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { AlquileresService } from '../application/alquileres.service';
import { ContratosService } from '../application/contratos.service';
import { ActivarAlquilerDto } from './dto/activar-alquiler.dto';
import { CrearContratoDto } from './dto/crear-contrato.dto';

/**
 * Requiere sesión real (feat/auth-mvp) salvo las lecturas, marcadas
 * `@Public()` explícitamente método por método — sin `@Roles(...)`
 * todavía: no hay una política de negocio definida para este dominio más
 * allá de "estar autenticado" (ver matriz de endpoints del informe).
 */
@Controller('contratos')
export class ContratosController {
  constructor(
    private readonly contratos: ContratosService,
    private readonly alquileres: AlquileresService,
  ) {}

  @Get()
  @Public()
  listarPorPropiedad(@Query('propiedadId') propiedadId: string) {
    return this.contratos.listarPorPropiedad(propiedadId);
  }

  @Get(':id')
  @Public()
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.contratos.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearContratoDto, @CurrentUserId() actorId: string) {
    return this.contratos.crear(dto, actorId);
  }

  @Get(':id/alquiler')
  @Public()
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
}

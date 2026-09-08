import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { AlquileresService } from '../application/alquileres.service';
import { ContratosService } from '../application/contratos.service';
import { ActivarAlquilerDto } from './dto/activar-alquiler.dto';
import { CrearContratoDto } from './dto/crear-contrato.dto';

/** Público en esta etapa (temporal, sin login real todavía). */
@Controller('contratos')
@Public()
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
  obtener(@Param('id') id: string) {
    return this.contratos.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearContratoDto, @ActorId() actorId: string) {
    return this.contratos.crear(dto, actorId);
  }

  @Get(':id/alquiler')
  obtenerAlquiler(@Param('id') id: string) {
    return this.alquileres.obtenerPorContrato(id);
  }

  @Post(':id/alquiler')
  activarAlquiler(@Param('id') id: string, @Body() dto: ActivarAlquilerDto, @ActorId() actorId: string) {
    return this.alquileres.activar(id, dto, actorId);
  }
}

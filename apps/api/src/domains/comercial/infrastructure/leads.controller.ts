import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { LeadsService } from '../application/leads.service';
import { ActualizarLeadDto } from './dto/actualizar-lead.dto';
import { AsignarAgenteLeadDto } from './dto/asignar-agente-lead.dto';
import { CambiarEstadoLeadDto } from './dto/cambiar-estado-lead.dto';
import { CrearLeadDto } from './dto/crear-lead.dto';

/** Público en esta etapa (temporal, sin login real todavía) — ver `ActorId` para cómo se identifica igual a quién hace cada escritura. */
@Controller('leads')
@Public()
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Post()
  crear(@Body() dto: CrearLeadDto, @ActorId() actorId: string) {
    return this.leads.crear(dto, actorId);
  }

  @Get()
  listar(
    @Query('contactoId') contactoId?: string,
    @Query('estadoCodigo') estadoCodigo?: string,
    @Query('agenteAsignadoId') agenteAsignadoId?: string,
  ) {
    return this.leads.listar({ contactoId, estadoCodigo, agenteAsignadoId });
  }

  @Get(':id')
  obtener(@Param('id') id: string) {
    return this.leads.obtener(id);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarLeadDto, @ActorId() actorId: string) {
    return this.leads.actualizar(id, dto, actorId);
  }

  @Patch(':id/estado')
  cambiarEstado(@Param('id') id: string, @Body() dto: CambiarEstadoLeadDto, @ActorId() actorId: string) {
    return this.leads.cambiarEstado(id, dto, actorId);
  }

  @Patch(':id/agente')
  asignarAgente(@Param('id') id: string, @Body() dto: AsignarAgenteLeadDto, @ActorId() actorId: string) {
    return this.leads.asignarAgente(id, dto, actorId);
  }
}

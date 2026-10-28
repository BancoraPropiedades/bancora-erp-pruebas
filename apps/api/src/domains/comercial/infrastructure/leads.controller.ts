import { Body, Controller, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { LeadsService } from '../application/leads.service';
import { ActualizarLeadDto } from './dto/actualizar-lead.dto';
import { AsignarAgenteLeadDto } from './dto/asignar-agente-lead.dto';
import { CambiarEstadoLeadDto } from './dto/cambiar-estado-lead.dto';
import { CrearLeadDto } from './dto/crear-lead.dto';

/**
 * Requiere sesión real en todos los métodos, lecturas incluidas (2026-09-24:
 * antes las lecturas eran `@Public()` y exponían datos de clientes sin
 * login; las pantallas que leen desde el servidor ahora reenvían la
 * cookie de sesión) — sin `@Roles(...)` todavía: no hay una política de
 * negocio definida más allá de "estar autenticado".
 *
 * `agenteAsignadoId` (ver `asignarAgente`) es un dato de negocio — quién
 * es responsable del Lead — completamente independiente de `actorId`
 * (quién ejecuta la asignación); nunca se confunden (Fase 8 del informe).
 */
@Controller('leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Post()
  crear(@Body() dto: CrearLeadDto, @CurrentUserId() actorId: string) {
    return this.leads.crear(dto, actorId);
  }

  @Get()
  listar(
    @Query('contactoId') contactoId?: string,
    @Query('estadoCodigo') estadoCodigo?: string,
    @Query('agenteAsignadoId') agenteAsignadoId?: string,
    /** `sinAgente=true`: los Leads viejos que quedaron sin agente. */
    @Query('sinAgente') sinAgente?: string,
  ) {
    return this.leads.listar({ contactoId, estadoCodigo, agenteAsignadoId, sinAgente: sinAgente === 'true' });
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.leads.obtener(id);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarLeadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.leads.actualizar(id, dto, actorId);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoLeadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.leads.cambiarEstado(id, dto, actorId);
  }

  @Patch(':id/agente')
  asignarAgente(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AsignarAgenteLeadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.leads.asignarAgente(id, dto, actorId);
  }
}

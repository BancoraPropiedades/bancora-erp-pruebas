import { Body, Controller, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { ConsultasService } from '../application/consultas.service';
import { ActualizarConsultaDto } from './dto/actualizar-consulta.dto';
import { ConfirmarCampoConsultaDto } from './dto/confirmar-campo-consulta.dto';
import { CrearConsultaDto } from './dto/crear-consulta.dto';
import { ExtraerDetalleConsultaDto } from './dto/extraer-detalle-consulta.dto';
import { VincularLeadConsultaDto } from './dto/vincular-lead-consulta.dto';
import { VincularOfertaConsultaDto } from './dto/vincular-oferta-consulta.dto';

/**
 * Requiere sesión real (feat/auth-mvp) salvo las lecturas, marcadas
 * `@Public()` explícitamente método por método — sin `@Roles(...)`
 * todavía: no hay una política de negocio definida para este dominio más
 * allá de "estar autenticado" (ver matriz de endpoints del informe).
 */
@Controller('consultas')
export class ConsultasController {
  constructor(private readonly consultas: ConsultasService) {}

  @Post()
  crear(@Body() dto: CrearConsultaDto, @CurrentUserId() actorId: string) {
    return this.consultas.crear(dto, actorId);
  }

  @Post('extraer')
  extraer(@Body() dto: ExtraerDetalleConsultaDto) {
    return this.consultas.extraerDesdeTexto(dto.detalle);
  }

  @Get()
  @Public()
  listar(
    @Query('contactoId') contactoId?: string,
    @Query('leadId') leadId?: string,
    @Query('estadoCodigo') estadoCodigo?: string,
    @Query('ofertaId') ofertaId?: string,
  ) {
    return this.consultas.listar({ contactoId, leadId, estadoCodigo, ofertaId });
  }

  @Get(':id')
  @Public()
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.consultas.obtener(id);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarConsultaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.consultas.actualizar(id, dto, actorId);
  }

  @Patch(':id/proveniencia')
  confirmarCampo(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmarCampoConsultaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.consultas.confirmarCampo(id, dto.campo, actorId);
  }

  @Patch(':id/lead')
  vincularLead(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VincularLeadConsultaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.consultas.vincularLead(id, dto.leadId, actorId);
  }

  @Patch(':id/oferta')
  vincularOferta(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VincularOfertaConsultaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.consultas.vincularOferta(id, dto.ofertaId, actorId);
  }
}

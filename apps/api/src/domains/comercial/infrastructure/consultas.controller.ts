import { Body, Controller, Get, Param, Patch, Post, Query, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { ConsultasService } from '../application/consultas.service';
import { ActualizarConsultaDto } from './dto/actualizar-consulta.dto';
import { AsignarAgenteConsultaDto } from './dto/asignar-agente-consulta.dto';
import { CambiarEstadoConsultaDto } from './dto/cambiar-estado-consulta.dto';
import { ConfirmarCampoConsultaDto } from './dto/confirmar-campo-consulta.dto';
import { CrearConsultaDto } from './dto/crear-consulta.dto';
import { ExtraerDetalleConsultaDto } from './dto/extraer-detalle-consulta.dto';
import { RegistroRapidoDto } from './dto/registro-rapido.dto';
import { VincularOfertaConsultaDto } from './dto/vincular-oferta-consulta.dto';

/**
 * Consultas: qué busca cada contacto y su seguimiento comercial (desde
 * 2026-11-18 reemplaza también a `/leads`). Requiere sesión real en todos
 * los métodos, lecturas incluidas — sin `@Roles(...)`: no hay una política
 * de negocio más allá de "estar autenticado".
 *
 * `agenteAsignadoId` es un dato de negocio (quién sigue la consulta),
 * independiente de `actorId` (quién ejecuta la acción).
 */
@Controller('consultas')
export class ConsultasController {
  constructor(private readonly consultas: ConsultasService) {}

  @Post()
  crear(@Body() dto: CrearConsultaDto, @CurrentUserId() actorId: string) {
    return this.consultas.crear(dto, actorId);
  }

  /** Registro en caliente: la persona (existente o nueva) y su consulta en un paso. */
  @Post('rapida')
  registroRapido(@Body() dto: RegistroRapidoDto, @CurrentUserId() actorId: string) {
    return this.consultas.registroRapido(dto, actorId);
  }

  @Post('extraer')
  extraer(@Body() dto: ExtraerDetalleConsultaDto) {
    return this.consultas.extraerDesdeTexto(dto.detalle);
  }

  @Get()
  listar(
    @Query('contactoId') contactoId?: string,
    @Query('estadoCodigo') estadoCodigo?: string,
    @Query('ofertaId') ofertaId?: string,
    @Query('agenteAsignadoId') agenteAsignadoId?: string,
    /** `sinAgente=true`: las que quedaron sin nadie que las siga. */
    @Query('sinAgente') sinAgente?: string,
    /** `abiertas=true`: ni concretadas ni perdidas. */
    @Query('abiertas') abiertas?: string,
    /** `operacion=compra,venta`: uno o varios tipos de operación. */
    @Query('operacion') operacion?: string,
  ) {
    return this.consultas.listar({
      contactoId,
      estadoCodigo,
      ofertaId,
      agenteAsignadoId,
      sinAgente: sinAgente === 'true',
      abiertas: abiertas === 'true',
      operaciones: operacion
        ? operacion
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : undefined,
    });
  }

  /** Declarado antes de `:id`: consultas abiertas por tipo de operación. */
  @Get('por-operacion')
  abiertasPorOperacion() {
    return this.consultas.abiertasPorOperacion();
  }

  @Get(':id')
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

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoConsultaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.consultas.cambiarEstado(id, dto, actorId);
  }

  @Patch(':id/agente')
  asignarAgente(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AsignarAgenteConsultaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.consultas.asignarAgente(id, dto.agenteAsignadoId, actorId);
  }

  @Patch(':id/proveniencia')
  confirmarCampo(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmarCampoConsultaDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.consultas.confirmarCampo(id, dto.campo, actorId);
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

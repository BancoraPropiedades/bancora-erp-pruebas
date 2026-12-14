import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { PropiedadesService } from '../application/propiedades.service';
import { ActualizarPropiedadDto } from './dto/actualizar-propiedad.dto';
import { CaracteristicaPropiedadDto } from './dto/caracteristica-propiedad.dto';
import { CambiarEstadoPropiedadDto } from './dto/cambiar-estado-propiedad.dto';
import { CrearPropiedadDto } from './dto/crear-propiedad.dto';
import { ListarPropiedadesQuery } from './dto/listar-propiedades.query';

/**
 * Requiere sesión real en todos los métodos — sin `@Roles(...)`: cualquier
 * Usuario del equipo carga y edita Propiedades (mismo criterio que el
 * resto de Operación Inmobiliaria; la matriz de permisos por rol es un
 * pendiente conocido de la auditoría del 2026-09-29).
 */
@Controller('propiedades')
export class PropiedadesController {
  constructor(private readonly propiedades: PropiedadesService) {}

  @Get()
  listar(@Query() filtros: ListarPropiedadesQuery) {
    return this.propiedades.listar(filtros);
  }

  /** Antes de `:id`: si no, "barrios" se tomaría como un id. */
  @Get('barrios')
  barrios() {
    return this.propiedades.barrios();
  }

  /** Etiquetas ya usadas, para sugerirlas. Antes de `:id`. */
  @Get('etiquetas')
  etiquetas() {
    return this.propiedades.etiquetasUsadas();
  }

  /** Propiedades vinculadas a un Contacto (titular, contratos, consultas). Antes de `:id`. */
  @Get('vinculadas')
  vinculadas(@Query('contactoId', ParseUUIDPipe) contactoId: string) {
    return this.propiedades.vinculadasAContacto(contactoId);
  }

  @Post(':id/archivar')
  @Roles(AccessRole.ADMINISTRADOR)
  @HttpCode(HttpStatus.OK)
  archivar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.propiedades.archivar(id, true, actorId);
  }

  @Post(':id/desarchivar')
  @Roles(AccessRole.ADMINISTRADOR)
  @HttpCode(HttpStatus.OK)
  desarchivar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.propiedades.archivar(id, false, actorId);
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.propiedades.obtener(id);
  }

  @Post()
  crear(@Body() dto: CrearPropiedadDto, @CurrentUserId() actorId: string) {
    return this.propiedades.crear(dto, actorId);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoPropiedadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.propiedades.cambiarEstado(id, dto.estado, dto.nota, actorId);
  }

  /** Agrega una característica (2026-12-14); si el nombre no existe en el catálogo, lo crea. */
  @Post(':id/caracteristicas')
  agregarCaracteristica(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CaracteristicaPropiedadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.propiedades.guardarCaracteristica(id, null, dto, actorId);
  }

  @Patch(':id/caracteristicas/:caracteristicaId')
  editarCaracteristica(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('caracteristicaId', ParseUUIDPipe) caracteristicaId: string,
    @Body() dto: CaracteristicaPropiedadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.propiedades.guardarCaracteristica(id, caracteristicaId, dto, actorId);
  }

  @Delete(':id/caracteristicas/:caracteristicaId')
  quitarCaracteristica(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('caracteristicaId', ParseUUIDPipe) caracteristicaId: string,
    @CurrentUserId() actorId: string,
  ) {
    return this.propiedades.quitarCaracteristica(id, caracteristicaId, actorId);
  }

  @Patch(':id')
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarPropiedadDto,
    @CurrentUserId() actorId: string,
  ) {
    return this.propiedades.actualizar(id, dto, actorId);
  }
}

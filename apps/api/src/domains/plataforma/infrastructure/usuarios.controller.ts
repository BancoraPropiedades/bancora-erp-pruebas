import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { UsuariosGestionService } from '../application/usuarios-gestion.service';
import { UsuariosService } from '../application/usuarios.service';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './dto/usuario.dto';

/**
 * `GET /usuarios`: cualquier usuario logueado (resuelve nombres en selects;
 * ningún endpoint enumera el staff sin sesión). El resto es el panel de
 * Usuarios (2026-10-10): solo administrador.
 */
@Controller('usuarios')
export class UsuariosController {
  constructor(
    private readonly usuarios: UsuariosService,
    private readonly gestion: UsuariosGestionService,
  ) {}

  @Get()
  listar() {
    return this.usuarios.listarActivos();
  }

  /** Todos, incluidos los desactivados, con estado de contraseña y Google Calendar. */
  @Get('gestion')
  @Roles(AccessRole.ADMINISTRADOR)
  listarGestion() {
    return this.gestion.listar();
  }

  /** Devuelve la contraseña temporal: la única vez que viaja en claro. */
  @Post()
  @Roles(AccessRole.ADMINISTRADOR)
  crear(@Body() dto: CrearUsuarioDto, @CurrentUserId() actorId: string) {
    return this.gestion.crear(dto, actorId);
  }

  @Patch(':id')
  @Roles(AccessRole.ADMINISTRADOR)
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarUsuarioDto, @CurrentUserId() actorId: string) {
    return this.gestion.actualizar(id, dto, actorId);
  }

  @Post(':id/desactivar')
  @HttpCode(HttpStatus.OK)
  @Roles(AccessRole.ADMINISTRADOR)
  desactivar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.gestion.desactivar(id, actorId);
  }

  @Post(':id/reactivar')
  @HttpCode(HttpStatus.OK)
  @Roles(AccessRole.ADMINISTRADOR)
  reactivar(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.gestion.reactivar(id, actorId);
  }

  @Post(':id/restablecer-password')
  @HttpCode(HttpStatus.OK)
  @Roles(AccessRole.ADMINISTRADOR)
  restablecerPassword(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.gestion.restablecerPassword(id, actorId);
  }
}

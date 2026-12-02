import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { AjustesAlquilerService } from '../application/ajustes-alquiler.service';
import { IndicesService } from '../application/indices.service';
import { CargarIndiceDto, ConfigurarAjusteDto, ConfirmarAjusteDto } from './dto/ajuste-alquiler.dto';

/**
 * Aumentos de alquiler por índice y valores de los índices (2026-12-02).
 * Ver y confirmar aumentos: cualquier usuario con sesión (como el resto de
 * Contratos). Forzar la consulta a las fuentes o cargar un valor a mano:
 * administración.
 */
@Controller()
export class AjustesAlquilerController {
  constructor(
    private readonly ajustes: AjustesAlquilerService,
    private readonly indices: IndicesService,
  ) {}

  /** Aumentos de los próximos `dias` días (45 por defecto) y los vencidos sin confirmar. */
  @Get('alquileres/aumentos')
  proximos(@Query('dias') dias?: string) {
    const n = Number(dias);
    return this.ajustes.proximos(Number.isFinite(n) && n >= 0 && n <= 400 ? n : 45);
  }

  /** El próximo aumento de un contrato (con la propuesta), o null si no tiene. */
  @Get('contratos/:id/alquiler/aumento')
  async delContrato(@Param('id', ParseUUIDPipe) id: string) {
    return (await this.ajustes.proximos(0, id))[0] ?? null;
  }

  @Patch('contratos/:id/alquiler/aumentos')
  configurar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ConfigurarAjusteDto, @CurrentUserId() actorId: string) {
    return this.ajustes.configurar(id, dto, actorId);
  }

  @Post('contratos/:id/alquiler/aumentos')
  confirmar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ConfirmarAjusteDto, @CurrentUserId() actorId: string) {
    return this.ajustes.confirmar(id, dto, actorId);
  }

  @Get('indices')
  resumen() {
    return this.indices.resumen();
  }

  @Post('indices/actualizar')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  async actualizar() {
    await this.indices.actualizar();
    return this.indices.resumen();
  }

  @Post('indices')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  cargar(@Body() dto: CargarIndiceDto, @CurrentUserId() actorId: string) {
    return this.indices.cargarManual(dto, actorId);
  }
}

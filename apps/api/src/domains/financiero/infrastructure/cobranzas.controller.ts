import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { CobranzasService } from '../application/cobranzas.service';
import { CorregirCobranzaDto } from './dto/corregir-cobranza.dto';
import { CrearCobranzaDto } from './dto/crear-cobranza.dto';

/**
 * Migrado a sesión real al integrar este slice a feat/auth-mvp (Etapa 1
 * del roadmap de deploy) — este slice se construyó antes del Auth MVP y
 * usaba el mecanismo temporal `@ActorId()`/`@Public()`, ya extinto. Mismo
 * criterio que el resto de Financiero (`movimientos-financieros.controller.ts`):
 * sin `@Public()`, `@Roles(...)` tiene efecto real. Sin `PATCH`/`PUT`/
 * `DELETE` — mismo criterio de inmutabilidad que Movimiento Financiero, la
 * única corrección es `POST :id/corregir`.
 */
@Controller('financiero/cobranzas')
export class CobranzasController {
  constructor(private readonly cobranzas: CobranzasService) {}

  @Get()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  listar(
    @Query('alquilerId') alquilerId?: string,
    @Query('contratoId') contratoId?: string,
    @Query('periodoDesde') periodoDesde?: string,
    @Query('periodoHasta') periodoHasta?: string,
  ) {
    return this.cobranzas.listar({ alquilerId, contratoId, periodoDesde, periodoHasta });
  }

  @Get(':id')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  obtener(@Param('id') id: string) {
    return this.cobranzas.obtener(id);
  }

  @Post()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  crear(@Body() dto: CrearCobranzaDto, @CurrentUserId() actorId: string, @Headers('idempotency-key') idempotencyKey?: string) {
    return this.cobranzas.crear(dto, actorId, idempotencyKey);
  }

  @Post(':id/corregir')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  corregir(
    @Param('id') id: string,
    @Body() dto: CorregirCobranzaDto,
    @CurrentUserId() actorId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.cobranzas.corregir(id, dto, actorId, idempotencyKey);
  }
}

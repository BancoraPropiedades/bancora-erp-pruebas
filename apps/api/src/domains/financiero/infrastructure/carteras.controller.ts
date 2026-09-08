import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import type { AmbitoCartera, EstadoCartera } from '@prisma/client';
import { ActorId } from '@infrastructure/auth/actor.decorator';
import { Public } from '@infrastructure/auth/public.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { CarterasService } from '../application/carteras.service';
import { CrearCarteraDto } from './dto/crear-cartera.dto';

/**
 * Público en esta etapa (temporal, sin login real todavía — mismo
 * mecanismo que el resto del CRM, ver docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md
 * sección A/S.1). `@Roles(...)` queda declarado igual, listo para cuando
 * el login real exista, aunque hoy no tenga efecto mientras el controller
 * siga `@Public()`.
 */
@Controller('financiero/carteras')
@Public()
export class CarterasController {
  constructor(private readonly carteras: CarterasService) {}

  @Get()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  listar(
    @Query('ambito') ambito?: AmbitoCartera,
    @Query('contactoId') contactoId?: string,
    @Query('estado') estado?: EstadoCartera,
  ) {
    return this.carteras.listar({ ambito, contactoId, estado });
  }

  @Get(':id')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  obtener(@Param('id') id: string) {
    return this.carteras.obtener(id);
  }

  @Post()
  @Roles(AccessRole.ADMINISTRADOR)
  crear(@Body() dto: CrearCarteraDto, @ActorId() actorId: string) {
    return this.carteras.crear(dto, actorId);
  }

  @Post(':id/desactivar')
  @Roles(AccessRole.ADMINISTRADOR)
  desactivar(@Param('id') id: string, @ActorId() actorId: string) {
    return this.carteras.desactivar(id, actorId);
  }
}

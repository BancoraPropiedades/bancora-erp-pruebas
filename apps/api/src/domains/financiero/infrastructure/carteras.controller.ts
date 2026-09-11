import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import type { AmbitoCartera, EstadoCartera } from '@prisma/client';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { CarterasService } from '../application/carteras.service';
import { CrearCarteraDto } from './dto/crear-cartera.dto';

/**
 * Financiero es el primer dominio con control de acceso real (feat/auth-mvp
 * — docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección I/S.1, ahora
 * cerrado): sin `@Public()`, `@Roles(...)` tiene efecto de verdad.
 */
@Controller('financiero/carteras')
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
  crear(@Body() dto: CrearCarteraDto, @CurrentUserId() actorId: string) {
    return this.carteras.crear(dto, actorId);
  }

  @Post(':id/desactivar')
  @Roles(AccessRole.ADMINISTRADOR)
  desactivar(@Param('id') id: string, @CurrentUserId() actorId: string) {
    return this.carteras.desactivar(id, actorId);
  }
}

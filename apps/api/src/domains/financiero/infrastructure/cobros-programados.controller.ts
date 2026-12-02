import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { AccessRole } from '@infrastructure/permissions/access-role.enum';
import { Roles } from '@infrastructure/permissions/roles.decorator';
import { CobrosProgramadosService, type VistaCobros } from '../application/cobros-programados.service';

export class CobrarProgramadoDto {
  @IsUUID()
  carteraDestinoId!: string;

  @IsDateString()
  fechaCobro!: string;

  /** Si no viene, la forma de pago acordada en el contrato. */
  @IsOptional()
  @IsString()
  metodoPagoCodigo?: string;
}

const VISTAS: VistaCobros[] = ['vencidos', 'proximos', 'pendientes', 'cobrados', 'todos'];

/** Agenda de cobros de Tesorería (2026-12-02): depósitos en cuotas y comisiones únicas. */
@Controller('financiero/cobros-programados')
export class CobrosProgramadosController {
  constructor(private readonly cobros: CobrosProgramadosService) {}

  @Get()
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  listar(@Query('vista') vista?: string, @Query('contratoId') contratoId?: string) {
    return this.cobros.listar({ vista: VISTAS.includes(vista as VistaCobros) ? (vista as VistaCobros) : undefined, contratoId });
  }

  @Post(':id/cobrar')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  cobrar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CobrarProgramadoDto, @CurrentUserId() actorId: string) {
    return this.cobros.cobrar(id, dto, actorId);
  }

  @Post(':id/anular')
  @Roles(AccessRole.ADMINISTRADOR, AccessRole.ADMINISTRACION_CONTABLE)
  anular(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() actorId: string) {
    return this.cobros.anular(id, actorId);
  }
}

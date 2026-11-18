import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  ParseIntPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { CurrentUserId } from '@infrastructure/auth/current-user.decorator';
import { CumpleanosService } from '../application/cumpleanos.service';

export class GuardarSaludoDto {
  /** `null` o vacío vuelve al saludo de Bancora. */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(1000)
  texto?: string | null;
}

/** Cumpleaños de los contactos y el saludo propio de cada usuario (2026-11-18). */
@Controller('cumpleanos')
export class CumpleanosController {
  constructor(private readonly cumpleanos: CumpleanosService) {}

  /** Quién cumple hoy y en los próximos `dias` (máximo 60). */
  @Get()
  proximos(
    @CurrentUserId() usuarioId: string,
    @Query('dias', new DefaultValuePipe(7), ParseIntPipe) dias: number,
  ) {
    return this.cumpleanos.proximos(usuarioId, Math.min(Math.max(dias, 0), 60));
  }

  @Get('saludo')
  verSaludo(@CurrentUserId() usuarioId: string) {
    return this.cumpleanos.verSaludo(usuarioId);
  }

  @Patch('saludo')
  guardarSaludo(@CurrentUserId() usuarioId: string, @Body() dto: GuardarSaludoDto) {
    return this.cumpleanos.guardarSaludo(usuarioId, dto.texto ?? null);
  }
}

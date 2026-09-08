import { Controller, Get } from '@nestjs/common';
import { Public } from '@infrastructure/auth/public.decorator';
import { UsuariosService } from '../application/usuarios.service';

/** Público en esta etapa (temporal) — ver nota en CatalogosController. */
@Controller('usuarios')
@Public()
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  listar() {
    return this.usuarios.listarActivos();
  }
}

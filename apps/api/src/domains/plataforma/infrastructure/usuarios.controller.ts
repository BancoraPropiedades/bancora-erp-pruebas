import { Controller, Get } from '@nestjs/common';
import { UsuariosService } from '../application/usuarios.service';

/**
 * Requiere sesión real (feat/auth-mvp, Fase 10 — docs/00_PROJECT_VISION.md
 * §5.1): ningún endpoint enumera el staff de Bancora sin autenticación.
 * Sin `@Roles(...)` todavía — no hay una política de negocio definida
 * sobre quién puede listar Usuarios más allá de "estar autenticado"; ver
 * la matriz de endpoints del informe de auth-mvp.
 */
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  listar() {
    return this.usuarios.listarActivos();
  }
}

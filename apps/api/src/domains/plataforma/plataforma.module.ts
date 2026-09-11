import { Module } from '@nestjs/common';
import { AuthModule } from '@infrastructure/auth/auth.module';
import { AuthService } from './application/auth.service';
import { CatalogosService } from './application/catalogos.service';
import { UsuariosService } from './application/usuarios.service';
import { AuthController } from './infrastructure/auth.controller';
import { CatalogosController } from './infrastructure/catalogos.controller';
import { UsuariosController } from './infrastructure/usuarios.controller';

/**
 * Dominio Plataforma (docs/01_SYSTEM_ARCHITECTURE.md §5).
 *
 * Usuario y Catálogo, más autenticación MVP (feat/auth-mvp): `AuthService`
 * usa `JwtService`/`PassportModule` ya registrados por `AuthModule`
 * (infraestructura transversal) — de ahí el `imports`. Sin gestión de
 * Usuarios (alta/edición) ni matriz de RBAC como catálogo todavía — eso
 * sigue siendo una etapa futura del dominio Plataforma completo. La
 * Auditoría real (antes solo Pino) también se conecta acá (`AuditService`,
 * en `src/infrastructure/audit`).
 */
@Module({
  imports: [AuthModule],
  providers: [CatalogosService, UsuariosService, AuthService],
  controllers: [CatalogosController, UsuariosController, AuthController],
  exports: [CatalogosService, UsuariosService],
})
export class PlataformaModule {}

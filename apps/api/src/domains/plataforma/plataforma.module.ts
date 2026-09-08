import { Module } from '@nestjs/common';
import { CatalogosService } from './application/catalogos.service';
import { UsuariosService } from './application/usuarios.service';
import { CatalogosController } from './infrastructure/catalogos.controller';
import { UsuariosController } from './infrastructure/usuarios.controller';

/**
 * Dominio Plataforma (docs/01_SYSTEM_ARCHITECTURE.md §5).
 *
 * Etapa 3 (CRM): implementación mínima de Usuario y Catálogo — lo que las
 * tablas del CRM necesitan como referencia (docs/02_DATABASE_DESIGN.md
 * v1.2). Sin login, sin matriz de RBAC propia y sin gestión de Usuarios
 * todavía — eso sigue siendo el dominio Plataforma completo, una etapa
 * futura. La Auditoría real (antes solo Pino) también se conecta acá
 * (`AuditService`, en `src/infrastructure/audit`).
 */
@Module({
  providers: [CatalogosService, UsuariosService],
  controllers: [CatalogosController, UsuariosController],
  exports: [CatalogosService, UsuariosService],
})
export class PlataformaModule {}

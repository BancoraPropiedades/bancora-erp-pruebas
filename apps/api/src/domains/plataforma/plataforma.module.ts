import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from '@infrastructure/auth/auth.module';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { CryptoModule } from '@infrastructure/crypto/crypto.module';
import { GoogleCalendarModule } from '@infrastructure/google-calendar/google-calendar.module';
import { AuthService } from './application/auth.service';
import { BusquedaService } from './application/busqueda.service';
import { CatalogosService } from './application/catalogos.service';
import { RevisionesService } from './application/revisiones.service';
import { GoogleCalendarConexionesService } from './application/google-calendar-conexiones.service';
import { UsuariosGestionService } from './application/usuarios-gestion.service';
import { UsuariosService } from './application/usuarios.service';
import { AuthController } from './infrastructure/auth.controller';
import { BusquedaController } from './infrastructure/busqueda.controller';
import { CatalogosController } from './infrastructure/catalogos.controller';
import { RevisionesController } from './infrastructure/revisiones.controller';
import { GoogleCalendarController } from './infrastructure/google-calendar.controller';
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
 *
 * Google Calendar (2026-09-22) es dueño de `GoogleCalendarConexion` por ser
 * una identidad de Usuario — exporta `GoogleCalendarConexionesService` para
 * que `GoogleCalendarSyncService` (dominio Productividad) la consuma sin
 * duplicar la tabla, mismo criterio que `CatalogosService`.
 */
@Module({
  imports: [
    AuthModule,
    AuditModule,
    CryptoModule,
    GoogleCalendarModule,
    // Límite de intentos de login/cambio de contraseña (LoginThrottlerGuard,
    // aplicado solo a esos endpoints): 10 por minuto y 30 por 15 minutos,
    // por IP + cuenta.
    ThrottlerModule.forRoot([
      { name: 'corto', ttl: 60_000, limit: 10 },
      { name: 'largo', ttl: 15 * 60_000, limit: 30 },
    ]),
  ],
  providers: [BusquedaService, CatalogosService, RevisionesService, UsuariosService, UsuariosGestionService, AuthService, GoogleCalendarConexionesService],
  controllers: [BusquedaController, CatalogosController, RevisionesController, UsuariosController, AuthController, GoogleCalendarController],
  exports: [CatalogosService, RevisionesService, UsuariosService, GoogleCalendarConexionesService],
})
export class PlataformaModule {}

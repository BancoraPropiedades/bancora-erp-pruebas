import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ComercialModule } from './domains/comercial/comercial.module';
import { FinancieroModule } from './domains/financiero/financiero.module';
import { OperacionInmobiliariaModule } from './domains/operacion-inmobiliaria/operacion-inmobiliaria.module';
import { PlataformaModule } from './domains/plataforma/plataforma.module';
import { ProductividadModule } from './domains/productividad/productividad.module';
import { AppConfigModule } from './infrastructure/config/app-config.module';
import { AuditModule } from './infrastructure/audit/audit.module';
import { AuthModule } from './infrastructure/auth/auth.module';
import { JwtAuthGuard } from './infrastructure/auth/jwt-auth.guard';
import { RedisModule } from './infrastructure/cache/redis.module';
import { HealthController } from './infrastructure/health/health.controller';
import { LoggingModule } from './infrastructure/logging/logging.module';
import { PermissionsModule } from './infrastructure/permissions/permissions.module';
import { RolesGuard } from './infrastructure/permissions/roles.guard';
import { PrismaModule } from './infrastructure/persistence/prisma.module';
import { StorageModule } from './infrastructure/storage/storage.module';

@Module({
  imports: [
    // Infraestructura transversal
    AppConfigModule,
    LoggingModule,
    PrismaModule,
    RedisModule,
    AuthModule,
    PermissionsModule,
    AuditModule,
    StorageModule,

    // Dominios de negocio (docs/01_SYSTEM_ARCHITECTURE.md §5) — vacíos en esta entrega
    ComercialModule,
    OperacionInmobiliariaModule,
    FinancieroModule,
    ProductividadModule,
    PlataformaModule,
  ],
  controllers: [HealthController],
  providers: [
    // La API es privada por defecto (docs/01_SYSTEM_ARCHITECTURE.md §15.7):
    // JwtAuthGuard corre primero (autenticación), RolesGuard después (autorización).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}

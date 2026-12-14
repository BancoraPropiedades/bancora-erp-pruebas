import { Module } from '@nestjs/common';
import { ComercialModule } from '@domains/comercial/comercial.module';
import { PlataformaModule } from '@domains/plataforma/plataforma.module';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { GLASSPROP_FEED_CLIENT, HttpGlasspropFeedClient } from '@infrastructure/feed-glassprop/glassprop-feed.client';
import { StorageModule } from '@infrastructure/storage/storage.module';
import { AjustesAlquilerService } from './application/ajustes-alquiler.service';
import { AlquileresService } from './application/alquileres.service';
import { IndicesService } from './application/indices.service';
import { AjustesAlquilerController } from './infrastructure/ajustes-alquiler.controller';
import { ContratosService } from './application/contratos.service';
import { DiferenciasWebService } from './application/diferencias-web.service';
import { ImportacionFeedService } from './application/importacion-feed.service';
import { OfertasService } from './application/ofertas.service';
import { PropiedadImagenesService } from './application/propiedad-imagenes.service';
import { PropiedadesService } from './application/propiedades.service';
import { TitularidadesService } from './application/titularidades.service';
import { ContratosController } from './infrastructure/contratos.controller';
import { ImportacionFeedController } from './infrastructure/importacion-feed.controller';
import { OfertasController } from './infrastructure/ofertas.controller';
import { PropiedadImagenesController } from './infrastructure/propiedad-imagenes.controller';
import { PropiedadesController } from './infrastructure/propiedades.controller';
import { PropiedadNotasController } from './infrastructure/propiedad-notas.controller';
import { PropiedadDocumentosController } from './infrastructure/propiedad-documentos.controller';
import { PropiedadDocumentosService } from './application/propiedad-documentos.service';
import { PropiedadServiciosController } from './infrastructure/propiedad-servicios.controller';
import { PropiedadServiciosService } from './application/propiedad-servicios.service';
import { PropiedadNotasService } from './application/propiedad-notas.service';
import { TitularidadesController } from './infrastructure/titularidades.controller';

/**
 * Dominio Operación Inmobiliaria (docs/01_SYSTEM_ARCHITECTURE.md §5).
 *
 * Módulos: Propiedades, Contratos, Alquileres — ciclo de vida comercial,
 * jurídico y operativo de los inmuebles administrados y de las relaciones
 * contractuales sobre ellos.
 *
 * Etapa 3 (CRM): implementación mínima de Propiedad (solo lectura) y
 * Oferta (docs/01_5_DOMAIN_MODEL.md v1.4).
 *
 * Vertical slice (docs/02_DATABASE_DESIGN.md v1.3 §31): se implementan
 * Titularidad, Contrato y Alquiler. Importa `ComercialModule` porque
 * `TitularidadesService` resuelve/crea la Asignación de Rol Propietario de
 * un Contacto (`AsignacionesRolService`) — misma dirección de dependencia
 * ya aprobada (Operación Inmobiliaria depende de Comercial, nunca al
 * revés, docs/01_SYSTEM_ARCHITECTURE.md §7). Reserva sigue sin implementar
 * (fuera de alcance de este slice, ver README.md de esta carpeta).
 */
@Module({
  imports: [PlataformaModule, ComercialModule, AuditModule, StorageModule],
  providers: [
    PropiedadNotasService,
    PropiedadDocumentosService,
    PropiedadServiciosService,
    { provide: GLASSPROP_FEED_CLIENT, useClass: HttpGlasspropFeedClient },
    ImportacionFeedService,
    DiferenciasWebService,
    PropiedadesService,
    PropiedadImagenesService, OfertasService, TitularidadesService, ContratosService, AlquileresService, IndicesService, AjustesAlquilerService],
  controllers: [PropiedadesController, PropiedadNotasController, PropiedadDocumentosController, PropiedadServiciosController, PropiedadImagenesController, ImportacionFeedController, OfertasController, TitularidadesController, ContratosController, AjustesAlquilerController],
  exports: [PropiedadesService, OfertasService, TitularidadesService, ContratosService, AlquileresService, AjustesAlquilerService],
})
export class OperacionInmobiliariaModule {}

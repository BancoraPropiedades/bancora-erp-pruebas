import { Module } from '@nestjs/common';
import { PlataformaModule } from '@domains/plataforma/plataforma.module';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { GeminiModule } from '@infrastructure/gemini/gemini.module';
import { AsignacionesRolService } from './application/asignaciones-rol.service';
import { ContactosService } from './application/contactos.service';
import { ConsultasService } from './application/consultas.service';
import { ConversacionesService } from './application/conversaciones.service';
import { CumpleanosService } from './application/cumpleanos.service';
import { ImportacionContactosService } from './application/importacion-contactos.service';
import { InteraccionesService } from './application/interacciones.service';
import { AsignacionesRolController } from './infrastructure/asignaciones-rol.controller';
import { ContactosController } from './infrastructure/contactos.controller';
import { ConsultasController } from './infrastructure/consultas.controller';
import { ConversacionesController } from './infrastructure/conversaciones.controller';
import { CumpleanosController } from './infrastructure/cumpleanos.controller';
import { EtiquetasContactoController } from './infrastructure/etiquetas-contacto.controller';
import { ImportacionContactosController } from './infrastructure/importacion-contactos.controller';
import { InteraccionesController } from './infrastructure/interacciones.controller';

/**
 * Dominio Comercial (docs/01_SYSTEM_ARCHITECTURE.md §5).
 *
 * Módulo: Contactos — módulo maestro de personas, empresas y organismos,
 * y de los roles de negocio que cada uno tiene (docs/00_PROJECT_VISION.md
 * §5.2). Es el dominio del que dependen todos los demás y del que él no
 * depende de ninguno — salvo `PlataformaModule` para resolver Catálogo
 * (`CatalogosService`), que es infraestructura transversal, no otro
 * dominio de negocio (docs/01_SYSTEM_ARCHITECTURE.md §7).
 *
 * Etapa 3 (CRM): Consulta y lectura de Conversación/Mensaje
 * (docs/01_5_DOMAIN_MODEL.md v1.4). Desde 2026-11-18 la Consulta absorbió
 * al Lead (ya no hay `LeadsService`).
 *
 * Vertical slice (docs/02_DATABASE_DESIGN.md v1.3 §31): Contacto deja de
 * ser de solo lectura (alta/edición básica) y se implementa Asignación de
 * Rol. `AsignacionesRolService` se exporta porque `OperacionInmobiliariaModule`
 * (TitularidadesService/ContratosService) necesita resolver, en modo
 * lectura, si un Contacto tiene el rol Propietario vigente — la misma
 * dirección de dependencia ya aprobada (Operación Inmobiliaria depende de
 * Comercial, nunca al revés). El Hub completo de Contactos del prototipo
 * sigue fuera de alcance (ver README.md de esta carpeta).
 */
@Module({
  imports: [PlataformaModule, AuditModule, GeminiModule],
  providers: [
    ContactosService,
    ConsultasService,
    ConversacionesService,
    AsignacionesRolService,
    InteraccionesService,
    ImportacionContactosService,
    CumpleanosService,
  ],
  controllers: [
    ImportacionContactosController,
    ContactosController,
    ConsultasController,
    ConversacionesController,
    AsignacionesRolController,
    InteraccionesController,
    CumpleanosController,
    EtiquetasContactoController,
  ],
  exports: [ContactosService, ConsultasService, ConversacionesService, AsignacionesRolService],
})
export class ComercialModule {}

import { Module } from '@nestjs/common';
import { AnthropicModule } from '@infrastructure/anthropic/anthropic.module';
import { AuditModule } from '@infrastructure/audit/audit.module';
import { GoogleCalendarModule } from '@infrastructure/google-calendar/google-calendar.module';
import { PptxModule } from '@infrastructure/pptx/pptx.module';
import { StorageModule } from '@infrastructure/storage/storage.module';
import { PlataformaModule } from '@domains/plataforma/plataforma.module';
import { GeminiModule } from '@infrastructure/gemini/gemini.module';
import { EtiquetasTareaService } from './application/etiquetas-tarea.service';
import { EventosAgendaService } from './application/eventos-agenda.service';
import { GoogleCalendarImportService } from './application/google-calendar-import.service';
import { GoogleCalendarSyncService } from './application/google-calendar-sync.service';
import { GoogleTasksSyncService } from './application/google-tasks-sync.service';
import { PlantillasPresentacionService } from './application/plantillas-presentacion.service';
import { PresentacionesService } from './application/presentaciones.service';
import { AsistenteVozService } from './application/asistente-voz.service';
import { NotasPersonalesService } from './application/notas-personales.service';
import { NotificacionesService } from './application/notificaciones.service';
import { TareasService } from './application/tareas.service';
import { EtiquetasTareaController } from './infrastructure/etiquetas-tarea.controller';
import { EventosAgendaController } from './infrastructure/eventos-agenda.controller';
import { PlantillasPresentacionController } from './infrastructure/plantillas-presentacion.controller';
import { PresentacionesController } from './infrastructure/presentaciones.controller';
import { AsistenteVozController } from './infrastructure/asistente-voz.controller';
import { NotasPersonalesController } from './infrastructure/notas-personales.controller';
import { NotificacionesController } from './infrastructure/notificaciones.controller';
import { TareasController } from './infrastructure/tareas.controller';

/**
 * Dominio Productividad (docs/01_SYSTEM_ARCHITECTURE.md §5).
 *
 * El motor de presentaciones generadas con IA (PlantillaPresentacion +
 * Presentacion) fue el primer módulo real del dominio. Tareas y Agenda
 * (2026-09-22, pedido directo del cliente) son el segundo — Documentos
 * sigue sin implementar. `PlataformaModule` se importa acá por
 * `CatalogosService` (resolver `tipo_evento_agenda`) y por
 * `GoogleCalendarConexionesService` (dueño de la conexión de cada Usuario
 * con su Google Calendar) — `GoogleCalendarSyncService` la consume para
 * sincronizar Tareas/Eventos de Agenda, mismo criterio que `comercial.module.ts`.
 */
@Module({
  imports: [PlataformaModule, AuditModule, AnthropicModule, GeminiModule, GoogleCalendarModule, PptxModule, StorageModule],
  providers: [PlantillasPresentacionService, PresentacionesService, TareasService, EtiquetasTareaService, EventosAgendaService, GoogleCalendarSyncService, GoogleCalendarImportService, GoogleTasksSyncService, NotasPersonalesService, NotificacionesService, AsistenteVozService],
  controllers: [AsistenteVozController, NotasPersonalesController, NotificacionesController, PlantillasPresentacionController, PresentacionesController, TareasController, EtiquetasTareaController, EventosAgendaController],
  exports: [PlantillasPresentacionService, PresentacionesService, TareasService, EventosAgendaService],
})
export class ProductividadModule {}

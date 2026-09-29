-- AlterTable
ALTER TABLE "google_calendar_conexiones" ADD COLUMN     "ultima_sincronizacion" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "google_calendar_eventos" ADD COLUMN     "importado_de_google" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "google_calendar_eventos_usuario_id_google_event_id_idx" ON "google_calendar_eventos"("usuario_id", "google_event_id");

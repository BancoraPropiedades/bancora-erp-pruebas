-- AlterTable
ALTER TABLE "google_calendar_conexiones" ADD COLUMN     "exportacion_inicial_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "google_calendar_eventos" ADD COLUMN     "avisos_aplicados" BOOLEAN NOT NULL DEFAULT false;


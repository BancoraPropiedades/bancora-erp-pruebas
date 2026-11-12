-- AlterTable
ALTER TABLE "tareas" ADD COLUMN     "recordatorio_at" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "tareas_recordatorio_at_idx" ON "tareas"("recordatorio_at");


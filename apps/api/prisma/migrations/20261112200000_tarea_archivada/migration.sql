-- AlterTable
ALTER TABLE "tareas" ADD COLUMN     "archivada_at" TIMESTAMPTZ(6),
ADD COLUMN     "archivada_por" UUID;

-- CreateIndex
CREATE INDEX "tareas_archivada_at_idx" ON "tareas"("archivada_at");


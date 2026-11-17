-- Google Tasks (2026-11-17, punto 3.6 del plan de mejoras)
ALTER TABLE "google_calendar_conexiones" ADD COLUMN "tasks_lista_id" TEXT,
ADD COLUMN "tasks_ultima_sincronizacion" TIMESTAMPTZ(6);

CREATE TABLE "google_task_vinculos" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "tarea_id" UUID NOT NULL,
    "google_task_id" TEXT NOT NULL,
    "google_actualizado" TEXT NOT NULL,
    "sincronizado_at" TIMESTAMPTZ(6) NOT NULL,
    "borrada_en_google" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "google_task_vinculos_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "google_task_vinculos_tarea_id_key" ON "google_task_vinculos"("tarea_id");
CREATE UNIQUE INDEX "google_task_vinculos_usuario_id_google_task_id_key" ON "google_task_vinculos"("usuario_id", "google_task_id");

ALTER TABLE "google_task_vinculos" ADD CONSTRAINT "google_task_vinculos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

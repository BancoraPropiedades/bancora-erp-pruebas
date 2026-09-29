-- CreateEnum
CREATE TYPE "estado_evento_agenda" AS ENUM ('PLANIFICADO', 'REALIZADO', 'NO_REALIZADO', 'REPROGRAMADO');

-- CreateEnum
CREATE TYPE "estado_tarea" AS ENUM ('PENDIENTE', 'EN_PROGRESO', 'COMPLETADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "prioridad_tarea" AS ENUM ('BAJA', 'MEDIA', 'ALTA');

-- CreateTable
CREATE TABLE "eventos_agenda" (
    "id" UUID NOT NULL,
    "tipo_evento_id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "fecha_hora" TIMESTAMPTZ(6) NOT NULL,
    "duracion_minutos" INTEGER,
    "estado" "estado_evento_agenda" NOT NULL DEFAULT 'PLANIFICADO',
    "contacto_id" UUID,
    "propiedad_id" UUID,
    "contrato_id" UUID,
    "agente_asignado_id" UUID NOT NULL,
    "resultado_notas" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "eventos_agenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tareas" (
    "id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT,
    "estado" "estado_tarea" NOT NULL DEFAULT 'PENDIENTE',
    "prioridad" "prioridad_tarea" NOT NULL DEFAULT 'MEDIA',
    "asignado_a_id" UUID NOT NULL,
    "fecha_vencimiento" DATE,
    "completada_at" TIMESTAMPTZ(6),
    "contacto_id" UUID,
    "propiedad_id" UUID,
    "contrato_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "tareas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventos_agenda_agente_asignado_id_fecha_hora_idx" ON "eventos_agenda"("agente_asignado_id", "fecha_hora");

-- CreateIndex
CREATE INDEX "eventos_agenda_contacto_id_idx" ON "eventos_agenda"("contacto_id");

-- CreateIndex
CREATE INDEX "eventos_agenda_propiedad_id_idx" ON "eventos_agenda"("propiedad_id");

-- CreateIndex
CREATE INDEX "eventos_agenda_contrato_id_idx" ON "eventos_agenda"("contrato_id");

-- CreateIndex
CREATE INDEX "eventos_agenda_estado_idx" ON "eventos_agenda"("estado");

-- CreateIndex
CREATE INDEX "tareas_asignado_a_id_estado_idx" ON "tareas"("asignado_a_id", "estado");

-- CreateIndex
CREATE INDEX "tareas_fecha_vencimiento_idx" ON "tareas"("fecha_vencimiento");

-- CreateIndex
CREATE INDEX "tareas_contacto_id_idx" ON "tareas"("contacto_id");

-- CreateIndex
CREATE INDEX "tareas_propiedad_id_idx" ON "tareas"("propiedad_id");

-- CreateIndex
CREATE INDEX "tareas_contrato_id_idx" ON "tareas"("contrato_id");

-- AddForeignKey
ALTER TABLE "eventos_agenda" ADD CONSTRAINT "eventos_agenda_tipo_evento_id_fkey" FOREIGN KEY ("tipo_evento_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_agenda" ADD CONSTRAINT "eventos_agenda_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_agenda" ADD CONSTRAINT "eventos_agenda_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_agenda" ADD CONSTRAINT "eventos_agenda_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_agenda" ADD CONSTRAINT "eventos_agenda_agente_asignado_id_fkey" FOREIGN KEY ("agente_asignado_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_asignado_a_id_fkey" FOREIGN KEY ("asignado_a_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

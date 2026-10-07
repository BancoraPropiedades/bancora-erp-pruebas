-- CreateTable
CREATE TABLE "etiquetas_tarea" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "descripcion" TEXT,
    "archivada_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "etiquetas_tarea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarea_etiquetas" (
    "tarea_id" UUID NOT NULL,
    "etiqueta_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "tarea_etiquetas_pkey" PRIMARY KEY ("tarea_id","etiqueta_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "etiquetas_tarea_nombre_key" ON "etiquetas_tarea"("nombre");

-- CreateIndex
CREATE INDEX "tarea_etiquetas_etiqueta_id_idx" ON "tarea_etiquetas"("etiqueta_id");

-- AddForeignKey
ALTER TABLE "tarea_etiquetas" ADD CONSTRAINT "tarea_etiquetas_tarea_id_fkey" FOREIGN KEY ("tarea_id") REFERENCES "tareas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarea_etiquetas" ADD CONSTRAINT "tarea_etiquetas_etiqueta_id_fkey" FOREIGN KEY ("etiqueta_id") REFERENCES "etiquetas_tarea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


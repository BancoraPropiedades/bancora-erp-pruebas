-- CreateEnum
CREATE TYPE "estado_presentacion" AS ENUM ('BORRADOR', 'GENERANDO', 'LISTA', 'ERROR');

-- CreateTable
CREATE TABLE "plantillas_presentacion" (
    "id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT,
    "color_primario" TEXT NOT NULL,
    "color_secundario" TEXT NOT NULL,
    "color_acento" TEXT NOT NULL,
    "fuente_titulo" TEXT NOT NULL,
    "fuente_texto" TEXT NOT NULL,
    "slides" JSONB NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID NOT NULL,

    CONSTRAINT "plantillas_presentacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "presentaciones" (
    "id" UUID NOT NULL,
    "plantilla_id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "idea" TEXT NOT NULL,
    "estado" "estado_presentacion" NOT NULL DEFAULT 'BORRADOR',
    "contenido_ia" JSONB,
    "archivo_key" TEXT,
    "error_mensaje" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID NOT NULL,

    CONSTRAINT "presentaciones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "presentaciones_plantilla_id_idx" ON "presentaciones"("plantilla_id");

-- AddForeignKey
ALTER TABLE "presentaciones" ADD CONSTRAINT "presentaciones_plantilla_id_fkey" FOREIGN KEY ("plantilla_id") REFERENCES "plantillas_presentacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

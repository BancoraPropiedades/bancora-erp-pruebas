-- CreateEnum
CREATE TYPE "categoria_documento_propiedad" AS ENUM ('ESCRITURA', 'PLANO', 'CONTRATO', 'IMPUESTOS_SERVICIOS', 'REGLAMENTO', 'TASACION', 'OTRO');

-- CreateTable
CREATE TABLE "propiedad_documentos" (
    "id" UUID NOT NULL,
    "propiedad_id" UUID NOT NULL,
    "categoria" "categoria_documento_propiedad" NOT NULL DEFAULT 'OTRO',
    "descripcion" TEXT,
    "nombre_original" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "tamano_bytes" INTEGER NOT NULL,
    "subido_por_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "propiedad_documentos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "propiedad_documentos_storage_key_key" ON "propiedad_documentos"("storage_key");

-- CreateIndex
CREATE INDEX "propiedad_documentos_propiedad_id_created_at_idx" ON "propiedad_documentos"("propiedad_id", "created_at");

-- AddForeignKey
ALTER TABLE "propiedad_documentos" ADD CONSTRAINT "propiedad_documentos_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "propiedad_documentos" ADD CONSTRAINT "propiedad_documentos_subido_por_id_fkey" FOREIGN KEY ("subido_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


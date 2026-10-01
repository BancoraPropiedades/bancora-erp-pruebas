-- CreateTable
CREATE TABLE "propiedad_imagenes" (
    "id" UUID NOT NULL,
    "propiedad_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "nombre_original" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "tamano_bytes" INTEGER NOT NULL,
    "ancho" INTEGER,
    "alto" INTEGER,
    "orden" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "propiedad_imagenes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "propiedad_imagenes_storage_key_key" ON "propiedad_imagenes"("storage_key");

-- CreateIndex
CREATE INDEX "propiedad_imagenes_propiedad_id_orden_idx" ON "propiedad_imagenes"("propiedad_id", "orden");

-- AddForeignKey
ALTER TABLE "propiedad_imagenes" ADD CONSTRAINT "propiedad_imagenes_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

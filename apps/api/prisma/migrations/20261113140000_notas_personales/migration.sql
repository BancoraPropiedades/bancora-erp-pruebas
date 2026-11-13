-- AlterEnum
ALTER TYPE "tipo_entidad_revisada" ADD VALUE 'NOTA_PERSONAL';

-- CreateTable
CREATE TABLE "notas_personales" (
    "id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "titulo" TEXT,
    "contenido" TEXT,
    "items" JSONB,
    "color" TEXT,
    "fijada_at" TIMESTAMPTZ(6),
    "archivada_at" TIMESTAMPTZ(6),
    "contacto_id" UUID,
    "propiedad_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "editada_at" TIMESTAMPTZ(6),

    CONSTRAINT "notas_personales_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notas_personales_autor_id_archivada_at_idx" ON "notas_personales"("autor_id", "archivada_at");

-- CreateIndex
CREATE INDEX "notas_personales_contacto_id_idx" ON "notas_personales"("contacto_id");

-- CreateIndex
CREATE INDEX "notas_personales_propiedad_id_idx" ON "notas_personales"("propiedad_id");

-- AddForeignKey
ALTER TABLE "notas_personales" ADD CONSTRAINT "notas_personales_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notas_personales" ADD CONSTRAINT "notas_personales_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notas_personales" ADD CONSTRAINT "notas_personales_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE SET NULL ON UPDATE CASCADE;


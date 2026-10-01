-- CreateEnum
CREATE TYPE "estado_propiedad" AS ENUM ('DISPONIBLE', 'RESERVADA', 'ALQUILADA', 'VENDIDA', 'RETIRADA');

-- AlterTable
ALTER TABLE "propiedades" ADD COLUMN     "estado" "estado_propiedad" NOT NULL DEFAULT 'DISPONIBLE',
ADD COLUMN     "estado_actualizado_en" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "propiedades_estado_idx" ON "propiedades"("estado");

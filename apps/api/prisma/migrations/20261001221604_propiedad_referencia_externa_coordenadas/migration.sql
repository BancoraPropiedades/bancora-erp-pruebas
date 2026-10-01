-- AlterTable
ALTER TABLE "propiedades" ADD COLUMN     "latitud" DECIMAL(9,6),
ADD COLUMN     "longitud" DECIMAL(9,6),
ADD COLUMN     "referencia_externa" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "propiedades_referencia_externa_key" ON "propiedades"("referencia_externa");


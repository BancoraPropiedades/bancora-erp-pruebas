-- AlterTable
ALTER TABLE "propiedades" ADD COLUMN     "direccion_unidad" TEXT,
ADD COLUMN     "expensas_moneda_id" UUID,
ADD COLUMN     "expensas_monto" DECIMAL(14,2),
ADD COLUMN     "instrucciones_acceso" TEXT,
ADD COLUMN     "notas_internas" TEXT,
ADD COLUMN     "servicios" TEXT,
ADD COLUMN     "ubicacion_llaves" TEXT;

-- AddForeignKey
ALTER TABLE "propiedades" ADD CONSTRAINT "propiedades_expensas_moneda_id_fkey" FOREIGN KEY ("expensas_moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

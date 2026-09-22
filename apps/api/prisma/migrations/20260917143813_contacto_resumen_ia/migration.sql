-- AlterTable
ALTER TABLE "contactos" ADD COLUMN     "resumen_ia" TEXT,
ADD COLUMN     "resumen_ia_generado_en" TIMESTAMPTZ(6);

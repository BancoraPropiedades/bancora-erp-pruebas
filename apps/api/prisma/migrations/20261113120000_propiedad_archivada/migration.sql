-- AlterTable
ALTER TABLE "propiedades" ADD COLUMN     "archivada_at" TIMESTAMPTZ(6),
ADD COLUMN     "archivada_por" UUID;


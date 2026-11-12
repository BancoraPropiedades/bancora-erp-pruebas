-- CreateEnum
CREATE TYPE "tipo_entidad_revisada" AS ENUM ('PROPIEDAD_NOTA', 'INTERACCION', 'LEAD');

-- CreateEnum
CREATE TYPE "tipo_interaccion" AS ENUM ('LLAMADA', 'WHATSAPP', 'CORREO', 'VISITA', 'REUNION', 'OTRO');

-- AlterTable
ALTER TABLE "propiedad_notas" ADD COLUMN     "editada_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "revisiones_texto" (
    "id" UUID NOT NULL,
    "entidad_tipo" "tipo_entidad_revisada" NOT NULL,
    "entidad_id" UUID NOT NULL,
    "campo" TEXT NOT NULL,
    "valor_anterior" TEXT,
    "editado_por_id" UUID NOT NULL,
    "editado_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "revisiones_texto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interacciones" (
    "id" UUID NOT NULL,
    "contacto_id" UUID NOT NULL,
    "tipo" "tipo_interaccion" NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL,
    "resumen" TEXT NOT NULL,
    "lead_id" UUID,
    "propiedad_id" UUID,
    "autor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "editada_at" TIMESTAMPTZ(6),

    CONSTRAINT "interacciones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "revisiones_texto_entidad_tipo_entidad_id_editado_at_idx" ON "revisiones_texto"("entidad_tipo", "entidad_id", "editado_at");

-- CreateIndex
CREATE INDEX "interacciones_contacto_id_fecha_idx" ON "interacciones"("contacto_id", "fecha");

-- CreateIndex
CREATE INDEX "interacciones_lead_id_idx" ON "interacciones"("lead_id");

-- CreateIndex
CREATE INDEX "interacciones_propiedad_id_idx" ON "interacciones"("propiedad_id");

-- AddForeignKey
ALTER TABLE "revisiones_texto" ADD CONSTRAINT "revisiones_texto_editado_por_id_fkey" FOREIGN KEY ("editado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacciones" ADD CONSTRAINT "interacciones_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacciones" ADD CONSTRAINT "interacciones_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacciones" ADD CONSTRAINT "interacciones_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interacciones" ADD CONSTRAINT "interacciones_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


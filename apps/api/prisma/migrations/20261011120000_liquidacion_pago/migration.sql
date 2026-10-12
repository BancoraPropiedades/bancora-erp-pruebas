-- AlterTable
ALTER TABLE "liquidaciones" ADD COLUMN     "pagada_por" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "liquidaciones_movimiento_id_key" ON "liquidaciones"("movimiento_id");

-- AddForeignKey
ALTER TABLE "liquidaciones" ADD CONSTRAINT "liquidaciones_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos_financieros"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Categoría del egreso con el que se le paga al propietario (también en prisma/catalogos.ts).
INSERT INTO "catalogo_valores" ("id", "catalogo_tipo_id", "codigo", "etiqueta", "activo")
SELECT gen_random_uuid(), t."id", 'liquidacion_propietario', 'Liquidación al propietario', true
FROM "catalogo_tipos" t
WHERE t."codigo" = 'categoria_movimiento_financiero'
ON CONFLICT ("catalogo_tipo_id", "codigo") DO NOTHING;

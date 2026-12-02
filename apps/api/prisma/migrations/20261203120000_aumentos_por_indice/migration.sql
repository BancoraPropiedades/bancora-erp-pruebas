-- Aumentos de alquiler por índice (2026-12-02, pedido del usuario):
-- valores del IPC (INDEC) y del ICL (BCRA), frecuencia de aumento y, si se
-- pacta, porcentaje fijo en la condición económica, y el detalle de cómo
-- se calculó cada monto que salió de un aumento. Solo agrega: no cambia
-- datos existentes (los alquileres actuales quedan sin frecuencia hasta
-- que se configure).
BEGIN;

CREATE TABLE "indices_valores" (
  "id" UUID NOT NULL,
  "indice" TEXT NOT NULL,
  "fecha" DATE NOT NULL,
  "valor" DECIMAL(18,6) NOT NULL,
  "fuente" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID,
  CONSTRAINT "indices_valores_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "indices_valores_indice_check" CHECK ("indice" IN ('ipc', 'icl')),
  CONSTRAINT "indices_valores_valor_check" CHECK ("valor" > 0)
);
CREATE UNIQUE INDEX "indices_valores_indice_fecha_key" ON "indices_valores"("indice", "fecha");

ALTER TABLE "alquiler_condiciones_economicas"
  ADD COLUMN "frecuencia_ajuste_meses" INTEGER,
  ADD COLUMN "porcentaje_ajuste" DECIMAL(7,4),
  ADD COLUMN "ajuste_detalle" TEXT,
  ADD CONSTRAINT "alquiler_condiciones_frecuencia_check" CHECK ("frecuencia_ajuste_meses" IS NULL OR "frecuencia_ajuste_meses" BETWEEN 1 AND 24),
  ADD CONSTRAINT "alquiler_condiciones_porcentaje_check" CHECK ("porcentaje_ajuste" IS NULL OR "porcentaje_ajuste" > 0);

-- Aumento por porcentaje fijo pactado (además de ICL, IPC y sin actualización).
INSERT INTO "catalogo_valores" ("id", "catalogo_tipo_id", "codigo", "etiqueta", "orden", "activo")
SELECT gen_random_uuid(), t."id", 'porcentaje_fijo', 'Porcentaje fijo', 3, true
FROM "catalogo_tipos" t
WHERE t."codigo" = 'indice_actualizacion'
ON CONFLICT ("catalogo_tipo_id", "codigo") DO NOTHING;

COMMIT;

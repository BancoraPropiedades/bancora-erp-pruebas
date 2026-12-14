-- Comisión de la operación por parte y en cuotas, y custodia del depósito
-- (2026-12-14, pedido del usuario). La comisión "Cobro único" se pasa a la
-- tabla nueva: una fila por cobro vigente, que sigue siendo el mismo.
BEGIN;

CREATE TYPE "custodia_deposito" AS ENUM ('PROPIETARIO', 'INMOBILIARIA', 'OTRO');
ALTER TABLE "contratos"
  ADD COLUMN "deposito_custodia" "custodia_deposito",
  ADD COLUMN "deposito_custodia_nota" TEXT;

CREATE TABLE "contrato_honorarios" (
  "id" UUID NOT NULL,
  "contrato_id" UUID NOT NULL,
  "contacto_id" UUID NOT NULL,
  "detalle" TEXT,
  "porcentaje" DECIMAL(7,4),
  "base" DECIMAL(14,2),
  "importe" DECIMAL(14,2) NOT NULL,
  "moneda_id" UUID NOT NULL,
  "cuotas" INTEGER NOT NULL,
  "primer_vencimiento" DATE NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID,
  CONSTRAINT "contrato_honorarios_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contrato_honorarios_importe_check" CHECK ("importe" > 0),
  CONSTRAINT "contrato_honorarios_cuotas_check" CHECK ("cuotas" BETWEEN 1 AND 36),
  CONSTRAINT "contrato_honorarios_porcentaje_check" CHECK (("porcentaje" IS NULL) = ("base" IS NULL))
);
CREATE INDEX "contrato_honorarios_contrato_id_idx" ON "contrato_honorarios"("contrato_id");
ALTER TABLE "contrato_honorarios"
  ADD CONSTRAINT "contrato_honorarios_contrato_id_fkey"
    FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "contrato_honorarios_contacto_id_fkey"
    FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "contrato_honorarios_moneda_id_fkey"
    FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "cobros_programados" ADD COLUMN "honorario_id" UUID;
CREATE INDEX "cobros_programados_honorario_id_idx" ON "cobros_programados"("honorario_id");
ALTER TABLE "cobros_programados"
  ADD CONSTRAINT "cobros_programados_honorario_id_fkey"
    FOREIGN KEY ("honorario_id") REFERENCES "contrato_honorarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Comisiones únicas ya cargadas (siempre fueron de una cuota).
INSERT INTO "contrato_honorarios"
  ("id", "contrato_id", "contacto_id", "importe", "moneda_id", "cuotas", "primer_vencimiento", "created_at", "created_by")
SELECT cp."id", cp."contrato_id", cp."contacto_id", cp."importe", cp."moneda_id", 1, cp."vencimiento", cp."created_at", cp."created_by"
FROM "cobros_programados" cp
JOIN "catalogo_valores" v ON v."id" = cp."concepto_id" AND v."codigo" = 'comision'
WHERE cp."estado" <> 'ANULADO';

UPDATE "cobros_programados" cp SET "honorario_id" = h."id"
FROM "contrato_honorarios" h WHERE h."id" = cp."id";

-- Solo los que quedaron representados en la tabla nueva.
UPDATE "contratos" c
SET "comision_tipo" = 'NINGUNA', "comision_monto" = NULL, "comision_moneda_id" = NULL, "comision_pagador" = NULL
WHERE c."comision_tipo" = 'UNICA'
  AND EXISTS (SELECT 1 FROM "contrato_honorarios" h WHERE h."contrato_id" = c."id");

COMMIT;

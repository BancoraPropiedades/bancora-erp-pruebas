-- Comisión de un contrato en tres modos (2026-12-02, pedido del usuario):
-- porcentaje del canon (como hasta ahora), suma fija por cada mes de
-- alquiler cobrado, o sin comisión. Los contratos existentes quedan como
-- estaban: con porcentaje → PORCENTAJE; sin porcentaje (ventas) → NINGUNA.
BEGIN;

CREATE TYPE "tipo_comision" AS ENUM ('PORCENTAJE', 'FIJA', 'NINGUNA');

ALTER TABLE "contratos"
  ADD COLUMN "comision_tipo" "tipo_comision" NOT NULL DEFAULT 'PORCENTAJE',
  ADD COLUMN "comision_monto" DECIMAL(14,2),
  ADD COLUMN "comision_moneda_id" UUID;

UPDATE "contratos" SET "comision_tipo" = 'NINGUNA' WHERE "comision_porcentaje" IS NULL;

ALTER TABLE "contratos" ADD CONSTRAINT "contratos_comision_moneda_id_fkey"
  FOREIGN KEY ("comision_moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Antes: una locación siempre exigía porcentaje. Ahora: cada modo pide lo suyo.
ALTER TABLE "contratos" DROP CONSTRAINT "contratos_comision_locacion_check";
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_comision_check" CHECK (
  ("comision_tipo" = 'PORCENTAJE' AND ("comision_porcentaje" IS NOT NULL OR "tipo_contrato" <> 'LOCACION'))
  OR ("comision_tipo" = 'FIJA' AND "comision_monto" IS NOT NULL AND "comision_moneda_id" IS NOT NULL)
  OR ("comision_tipo" = 'NINGUNA')
);

COMMIT;

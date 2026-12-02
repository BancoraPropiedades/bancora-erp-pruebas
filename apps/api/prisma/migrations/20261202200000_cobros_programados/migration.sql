-- Agenda de cobros (depósito en garantía por persona y en cuotas, comisión
-- única) y comisión de cobro único (2026-12-02, pedido del usuario).

-- Un valor nuevo de enum no se puede usar en la misma transacción en que se
-- crea: va primero y solo.
ALTER TYPE "tipo_comision" ADD VALUE IF NOT EXISTS 'UNICA' BEFORE 'NINGUNA';

BEGIN;

CREATE TYPE "pagador_comision" AS ENUM ('INQUILINO', 'PROPIETARIO');
CREATE TYPE "estado_cobro_programado" AS ENUM ('PENDIENTE', 'COBRADO', 'ANULADO');

ALTER TABLE "contratos" ADD COLUMN "comision_pagador" "pagador_comision";

-- La comisión única pide monto, moneda y quién la paga.
ALTER TABLE "contratos" DROP CONSTRAINT "contratos_comision_check";
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_comision_check" CHECK (
  ("comision_tipo" = 'PORCENTAJE' AND ("comision_porcentaje" IS NOT NULL OR "tipo_contrato" <> 'LOCACION'))
  OR ("comision_tipo" = 'FIJA' AND "comision_monto" IS NOT NULL AND "comision_moneda_id" IS NOT NULL)
  OR ("comision_tipo" = 'UNICA' AND "comision_monto" IS NOT NULL AND "comision_moneda_id" IS NOT NULL AND "comision_pagador" IS NOT NULL)
  OR ("comision_tipo" = 'NINGUNA')
);

CREATE TABLE "cobros_programados" (
  "id" UUID NOT NULL,
  "contrato_id" UUID NOT NULL,
  "contacto_id" UUID NOT NULL,
  "concepto_id" UUID NOT NULL,
  "cuota" INTEGER NOT NULL,
  "cuotas" INTEGER NOT NULL,
  "importe" DECIMAL(14,2) NOT NULL,
  "moneda_id" UUID NOT NULL,
  "metodo_pago_id" UUID,
  "vencimiento" DATE NOT NULL,
  "estado" "estado_cobro_programado" NOT NULL DEFAULT 'PENDIENTE',
  "cobranza_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "updated_by" UUID,
  CONSTRAINT "cobros_programados_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cobros_programados_cuota_check" CHECK ("cuota" >= 1 AND "cuota" <= "cuotas"),
  CONSTRAINT "cobros_programados_importe_check" CHECK ("importe" > 0),
  CONSTRAINT "cobros_programados_cobrado_check" CHECK (("estado" = 'COBRADO') = ("cobranza_id" IS NOT NULL))
);

CREATE UNIQUE INDEX "cobros_programados_cobranza_id_key" ON "cobros_programados"("cobranza_id");
CREATE INDEX "cobros_programados_estado_vencimiento_idx" ON "cobros_programados"("estado", "vencimiento");
CREATE INDEX "cobros_programados_contrato_id_idx" ON "cobros_programados"("contrato_id");

ALTER TABLE "cobros_programados" ADD CONSTRAINT "cobros_programados_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cobros_programados" ADD CONSTRAINT "cobros_programados_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cobros_programados" ADD CONSTRAINT "cobros_programados_concepto_id_fkey" FOREIGN KEY ("concepto_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cobros_programados" ADD CONSTRAINT "cobros_programados_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cobros_programados" ADD CONSTRAINT "cobros_programados_metodo_pago_id_fkey" FOREIGN KEY ("metodo_pago_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "cobros_programados" ADD CONSTRAINT "cobros_programados_cobranza_id_fkey" FOREIGN KEY ("cobranza_id") REFERENCES "cobranzas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Conceptos nuevos de cobranza (el seed de catálogos corre después y solo los mantiene).
INSERT INTO "catalogo_valores" ("id", "catalogo_tipo_id", "codigo", "etiqueta", "orden", "activo")
SELECT gen_random_uuid(), t."id", v.codigo, v.etiqueta, v.orden, true
FROM "catalogo_tipos" t
CROSS JOIN (VALUES ('deposito_garantia', 'Depósito en garantía', 3), ('comision', 'Comisión / honorarios', 4)) AS v(codigo, etiqueta, orden)
WHERE t."codigo" = 'concepto_cobranza'
ON CONFLICT ("catalogo_tipo_id", "codigo") DO NOTHING;

COMMIT;

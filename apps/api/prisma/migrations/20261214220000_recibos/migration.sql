-- Recibos de Tesorería (2026-12-14, pedido del usuario): tablas nuevas. Una
-- cobranza puede quedar anulada (al anular su recibo) sin borrarse.
BEGIN;

CREATE TYPE "estado_recibo" AS ENUM ('BORRADOR', 'EMITIDO', 'COBRADO', 'ANULADO');

ALTER TABLE "cobranzas" ADD COLUMN "anulada_at" TIMESTAMPTZ(6);

CREATE TABLE "recibos" (
  "id" UUID NOT NULL,
  "numero" INTEGER,
  "estado" "estado_recibo" NOT NULL DEFAULT 'BORRADOR',
  "fecha" DATE NOT NULL,
  "propiedad_id" UUID,
  "contrato_id" UUID,
  "contacto_id" UUID,
  "pagador_nombre" TEXT NOT NULL,
  "moneda_id" UUID NOT NULL,
  "metodo_pago_id" UUID,
  "cartera_id" UUID,
  "total" DECIMAL(14,2) NOT NULL,
  "observaciones" TEXT,
  "emitido_at" TIMESTAMPTZ(6),
  "fecha_cobro" DATE,
  "anulado_at" TIMESTAMPTZ(6),
  "motivo_anulacion" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "updated_by" UUID,
  CONSTRAINT "recibos_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recibos_total_check" CHECK ("total" > 0),
  CONSTRAINT "recibos_numero_check" CHECK (("estado" = 'BORRADOR') = ("numero" IS NULL)),
  CONSTRAINT "recibos_cobrado_check" CHECK (
    "estado" <> 'COBRADO' OR ("cartera_id" IS NOT NULL AND "metodo_pago_id" IS NOT NULL AND "fecha_cobro" IS NOT NULL)
  ),
  CONSTRAINT "recibos_anulado_check" CHECK (("estado" = 'ANULADO') = ("motivo_anulacion" IS NOT NULL))
);
CREATE UNIQUE INDEX "recibos_numero_key" ON "recibos"("numero");
CREATE INDEX "recibos_estado_fecha_idx" ON "recibos"("estado", "fecha");
CREATE INDEX "recibos_propiedad_id_idx" ON "recibos"("propiedad_id");
CREATE INDEX "recibos_contrato_id_idx" ON "recibos"("contrato_id");
CREATE INDEX "recibos_contacto_id_idx" ON "recibos"("contacto_id");
ALTER TABLE "recibos"
  ADD CONSTRAINT "recibos_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "recibos_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "recibos_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "recibos_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "recibos_metodo_pago_id_fkey" FOREIGN KEY ("metodo_pago_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "recibos_cartera_id_fkey" FOREIGN KEY ("cartera_id") REFERENCES "carteras"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "recibo_items" (
  "id" UUID NOT NULL,
  "recibo_id" UUID NOT NULL,
  "orden" INTEGER NOT NULL,
  "concepto_id" UUID NOT NULL,
  "descripcion" TEXT,
  "periodo" DATE NOT NULL,
  "importe" DECIMAL(14,2) NOT NULL,
  "cobro_programado_id" UUID,
  "cobranza_id" UUID,
  "movimiento_id" UUID,
  CONSTRAINT "recibo_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recibo_items_importe_check" CHECK ("importe" > 0)
);
CREATE INDEX "recibo_items_recibo_id_idx" ON "recibo_items"("recibo_id");
CREATE INDEX "recibo_items_cobro_programado_id_idx" ON "recibo_items"("cobro_programado_id");
CREATE UNIQUE INDEX "recibo_items_cobranza_id_key" ON "recibo_items"("cobranza_id");
CREATE UNIQUE INDEX "recibo_items_movimiento_id_key" ON "recibo_items"("movimiento_id");
ALTER TABLE "recibo_items"
  ADD CONSTRAINT "recibo_items_recibo_id_fkey" FOREIGN KEY ("recibo_id") REFERENCES "recibos"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "recibo_items_concepto_id_fkey" FOREIGN KEY ("concepto_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "recibo_items_cobro_programado_id_fkey" FOREIGN KEY ("cobro_programado_id") REFERENCES "cobros_programados"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "recibo_items_cobranza_id_fkey" FOREIGN KEY ("cobranza_id") REFERENCES "cobranzas"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "recibo_items_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos_financieros"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;

-- Quién se queda con la comisión de un contrato (2026-12-10, pedido del
-- usuario): uno o varios contactos, cada uno con su porcentaje. Tabla nueva;
-- no toca datos existentes.
BEGIN;

CREATE TABLE "contrato_comision_beneficiarios" (
  "id" UUID NOT NULL,
  "contrato_id" UUID NOT NULL,
  "contacto_id" UUID NOT NULL,
  "porcentaje" DECIMAL(5,2) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID,
  CONSTRAINT "contrato_comision_beneficiarios_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contrato_comision_beneficiarios_porcentaje_check" CHECK ("porcentaje" > 0 AND "porcentaje" <= 100)
);
CREATE UNIQUE INDEX "contrato_comision_beneficiarios_contrato_id_contacto_id_key"
  ON "contrato_comision_beneficiarios"("contrato_id", "contacto_id");
ALTER TABLE "contrato_comision_beneficiarios"
  ADD CONSTRAINT "contrato_comision_beneficiarios_contrato_id_fkey"
    FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "contrato_comision_beneficiarios_contacto_id_fkey"
    FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;

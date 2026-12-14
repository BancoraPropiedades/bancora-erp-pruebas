-- Ficha única de Propiedad (2026-12-14, pedido del usuario): título interno,
-- etiquetas, calefacción, si paga expensas, y características con valor.
BEGIN;

ALTER TABLE "propiedades"
  ADD COLUMN "titulo_interno" TEXT,
  ADD COLUMN "etiquetas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "calefaccion" TEXT,
  ADD COLUMN "paga_expensas" BOOLEAN;

ALTER TABLE "propiedad_caracteristicas" ADD COLUMN "valor" TEXT;

-- Las que ya tienen un monto cargado, pagan expensas.
UPDATE "propiedades" SET "paga_expensas" = true WHERE "expensas_monto" > 0;

COMMIT;

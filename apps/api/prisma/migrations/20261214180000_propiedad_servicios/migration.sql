-- Servicios y cuentas de cada Propiedad (2026-12-14, pedido del usuario).
-- Tabla nueva; el texto libre "servicios" de la propiedad queda como está.
BEGIN;

CREATE TABLE "propiedad_servicios" (
  "id" UUID NOT NULL,
  "propiedad_id" UUID NOT NULL,
  "servicio" TEXT NOT NULL,
  "empresa" TEXT,
  "numero_cuenta" TEXT,
  "titular" TEXT,
  "observaciones" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "updated_by" UUID,
  CONSTRAINT "propiedad_servicios_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "propiedad_servicios_propiedad_id_idx" ON "propiedad_servicios"("propiedad_id");
ALTER TABLE "propiedad_servicios"
  ADD CONSTRAINT "propiedad_servicios_propiedad_id_fkey"
    FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;

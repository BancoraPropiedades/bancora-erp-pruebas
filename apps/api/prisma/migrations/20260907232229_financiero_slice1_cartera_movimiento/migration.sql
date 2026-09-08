-- CreateEnum
CREATE TYPE "ambito_cartera" AS ENUM ('EMPRESARIAL', 'PERSONAL');

-- CreateEnum
CREATE TYPE "estado_cartera" AS ENUM ('ACTIVA', 'INACTIVA');

-- CreateEnum
CREATE TYPE "tipo_movimiento_financiero" AS ENUM ('INGRESO', 'EGRESO', 'TRANSFERENCIA', 'AJUSTE');

-- CreateTable
CREATE TABLE "carteras" (
    "id" UUID NOT NULL,
    "ambito" "ambito_cartera" NOT NULL,
    "contacto_id" UUID,
    "tipo_id" UUID NOT NULL,
    "moneda_id" UUID NOT NULL,
    "nombre" TEXT NOT NULL,
    "estado" "estado_cartera" NOT NULL DEFAULT 'ACTIVA',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "carteras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_financieros" (
    "id" UUID NOT NULL,
    "tipo" "tipo_movimiento_financiero" NOT NULL,
    "importe" DECIMAL(14,2) NOT NULL,
    "moneda_id" UUID NOT NULL,
    "fecha" DATE NOT NULL,
    "cartera_origen_id" UUID,
    "cartera_destino_id" UUID,
    "categoria_id" UUID,
    "centro_gasto_id" UUID,
    "contacto_id" UUID,
    "propiedad_id" UUID,
    "contrato_id" UUID,
    "alquiler_id" UUID,
    "concepto" TEXT,
    "referencia_externa" TEXT,
    "ajusta_movimiento_id" UUID,
    "idempotency_key" TEXT,
    "responsable_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "movimientos_financieros_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "carteras_ambito_contacto_id_idx" ON "carteras"("ambito", "contacto_id");

-- CreateIndex
CREATE INDEX "carteras_estado_idx" ON "carteras"("estado");

-- CreateIndex
CREATE INDEX "carteras_tipo_id_idx" ON "carteras"("tipo_id");

-- CreateIndex
CREATE UNIQUE INDEX "movimientos_financieros_idempotency_key_key" ON "movimientos_financieros"("idempotency_key");

-- CreateIndex
CREATE INDEX "movimientos_financieros_cartera_origen_id_idx" ON "movimientos_financieros"("cartera_origen_id");

-- CreateIndex
CREATE INDEX "movimientos_financieros_cartera_destino_id_idx" ON "movimientos_financieros"("cartera_destino_id");

-- CreateIndex
CREATE INDEX "movimientos_financieros_fecha_idx" ON "movimientos_financieros"("fecha");

-- CreateIndex
CREATE INDEX "movimientos_financieros_categoria_id_idx" ON "movimientos_financieros"("categoria_id");

-- CreateIndex
CREATE INDEX "movimientos_financieros_centro_gasto_id_idx" ON "movimientos_financieros"("centro_gasto_id");

-- CreateIndex
CREATE INDEX "movimientos_financieros_contacto_id_idx" ON "movimientos_financieros"("contacto_id");

-- CreateIndex
CREATE INDEX "movimientos_financieros_propiedad_id_idx" ON "movimientos_financieros"("propiedad_id");

-- CreateIndex
CREATE INDEX "movimientos_financieros_ajusta_movimiento_id_idx" ON "movimientos_financieros"("ajusta_movimiento_id");

-- AddForeignKey
ALTER TABLE "carteras" ADD CONSTRAINT "carteras_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carteras" ADD CONSTRAINT "carteras_tipo_id_fkey" FOREIGN KEY ("tipo_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "carteras" ADD CONSTRAINT "carteras_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_cartera_origen_id_fkey" FOREIGN KEY ("cartera_origen_id") REFERENCES "carteras"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_cartera_destino_id_fkey" FOREIGN KEY ("cartera_destino_id") REFERENCES "carteras"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_centro_gasto_id_fkey" FOREIGN KEY ("centro_gasto_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_contacto_id_fkey" FOREIGN KEY ("contacto_id") REFERENCES "contactos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_alquiler_id_fkey" FOREIGN KEY ("alquiler_id") REFERENCES "alquileres"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_ajusta_movimiento_id_fkey" FOREIGN KEY ("ajusta_movimiento_id") REFERENCES "movimientos_financieros"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =========================================================================
-- CHECK constraints no expresables en el DSL de Prisma
-- (docs/02_DATABASE_DESIGN.md §7, §24; docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md
-- sección J) — agregados a mano sobre la migración generada, mismo flujo
-- ya anticipado por §25.3-25.5 de ese documento.
-- =========================================================================

-- Cartera: ambito <-> contacto_id (personal exige Contacto, empresarial lo prohíbe)
ALTER TABLE "carteras" ADD CONSTRAINT "carteras_ambito_contacto_check" CHECK (
  (ambito = 'PERSONAL' AND contacto_id IS NOT NULL)
  OR (ambito = 'EMPRESARIAL' AND contacto_id IS NULL)
);

-- MovimientoFinanciero: importe siempre positivo — el signo lo da `tipo` + qué columna de cartera está poblada, nunca un importe negativo.
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_importe_check" CHECK (importe > 0);

-- MovimientoFinanciero: coherencia tipo <-> Carteras presentes (invariante 18 del Domain Model — una transferencia nunca se cuenta como ingreso/egreso artificial).
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_tipo_cartera_check" CHECK (
  (tipo = 'INGRESO' AND cartera_destino_id IS NOT NULL AND cartera_origen_id IS NULL)
  OR (tipo = 'EGRESO' AND cartera_origen_id IS NOT NULL AND cartera_destino_id IS NULL)
  OR (tipo = 'TRANSFERENCIA' AND cartera_origen_id IS NOT NULL AND cartera_destino_id IS NOT NULL AND cartera_origen_id <> cartera_destino_id)
  OR (tipo = 'AJUSTE' AND (cartera_origen_id IS NOT NULL OR cartera_destino_id IS NOT NULL))
);

-- MovimientoFinanciero: una corrección nunca puede apuntar a sí misma (spec técnica sección G).
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_no_autocorreccion_check" CHECK (
  ajusta_movimiento_id IS NULL OR ajusta_movimiento_id <> id
);

-- =========================================================================
-- Trigger: saldo de Cartera nunca negativo
-- (invariante 28 de docs/01_5_DOMAIN_MODEL.md v1.6;
-- docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_1.md sección F) — capa 2 de
-- defensa en profundidad, independiente de la validación ya hecha en
-- `MovimientosFinancierosService` (capa 1, Aplicación). Protege contra
-- cualquier escritura que no pase por ese service (script de datos, acceso
-- directo, un bug futuro en otro service). Lockea la fila de la Cartera de
-- origen (FOR UPDATE) antes de sumar sus Movimientos — dentro de la misma
-- transacción que ya la lockeó en Aplicación, re-lockear es un no-op; entre
-- transacciones distintas, es lo que serializa el acceso concurrente al
-- mismo saldo derivado (spec técnica sección F). Se dispara para
-- EGRESO/TRANSFERENCIA y también para un AJUSTE con `cartera_origen_id`
-- poblado, porque económicamente drena esa Cartera igual que un egreso.
-- =========================================================================

CREATE OR REPLACE FUNCTION fn_validar_saldo_no_negativo() RETURNS TRIGGER AS $$
DECLARE
  saldo_actual NUMERIC(14,2);
BEGIN
  IF NEW.cartera_origen_id IS NULL THEN
    RETURN NEW;
  END IF;

  PERFORM 1 FROM carteras WHERE id = NEW.cartera_origen_id FOR UPDATE;

  SELECT
    COALESCE(SUM(importe) FILTER (WHERE cartera_destino_id = NEW.cartera_origen_id), 0)
    - COALESCE(SUM(importe) FILTER (WHERE cartera_origen_id = NEW.cartera_origen_id), 0)
  INTO saldo_actual
  FROM movimientos_financieros
  WHERE cartera_origen_id = NEW.cartera_origen_id OR cartera_destino_id = NEW.cartera_origen_id;

  IF (saldo_actual - NEW.importe) < 0 THEN
    RAISE EXCEPTION 'Saldo insuficiente en la Cartera %: disponible %, se intento afectar % (invariante 28 del Domain Model)',
      NEW.cartera_origen_id, saldo_actual, NEW.importe
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validar_saldo_no_negativo
  BEFORE INSERT ON "movimientos_financieros"
  FOR EACH ROW
  EXECUTE FUNCTION fn_validar_saldo_no_negativo();

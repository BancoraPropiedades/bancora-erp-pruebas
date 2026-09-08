-- CreateEnum
CREATE TYPE "pagador_gasto" AS ENUM ('BANCORA', 'INQUILINO', 'PROPIETARIO');

-- AlterTable
ALTER TABLE "movimientos_financieros" ADD COLUMN     "gasto_id" UUID;

-- CreateTable
CREATE TABLE "gastos" (
    "id" UUID NOT NULL,
    "propiedad_id" UUID NOT NULL,
    "contrato_id" UUID,
    "fecha" DATE NOT NULL,
    "categoria_id" UUID,
    "importe" DECIMAL(14,2) NOT NULL,
    "moneda_id" UUID NOT NULL,
    "porcentaje_responsable_propietario" DECIMAL(5,2) NOT NULL,
    "pagador" "pagador_gasto" NOT NULL,
    "ajusta_gasto_id" UUID,
    "idempotency_key" TEXT,
    "responsable_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "gastos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gastos_idempotency_key_key" ON "gastos"("idempotency_key");

-- CreateIndex
CREATE INDEX "gastos_propiedad_id_fecha_idx" ON "gastos"("propiedad_id", "fecha");

-- CreateIndex
CREATE INDEX "gastos_contrato_id_idx" ON "gastos"("contrato_id");

-- CreateIndex
CREATE INDEX "gastos_porcentaje_responsable_propietario_idx" ON "gastos"("porcentaje_responsable_propietario");

-- CreateIndex
CREATE INDEX "movimientos_financieros_gasto_id_idx" ON "movimientos_financieros"("gasto_id");

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_gasto_id_fkey" FOREIGN KEY ("gasto_id") REFERENCES "gastos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_propiedad_id_fkey" FOREIGN KEY ("propiedad_id") REFERENCES "propiedades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "catalogo_valores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_ajusta_gasto_id_fkey" FOREIGN KEY ("ajusta_gasto_id") REFERENCES "gastos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =========================================================================
-- CHECK constraints no expresables en el DSL de Prisma
-- (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_3.md; mismo flujo hand-edit ya
-- usado en las migraciones de Slice 1 y Slice 2)
-- =========================================================================

-- Gasto: importe siempre positivo.
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_importe_check" CHECK (importe > 0);

-- Gasto: porcentaje de responsabilidad del Propietario entre 0 y 100 (VO "Reparto de responsabilidad económica", docs/01_5_DOMAIN_MODEL.md v1.6 §9).
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_porcentaje_rango_check" CHECK (
  porcentaje_responsable_propietario >= 0 AND porcentaje_responsable_propietario <= 100
);

-- Gasto: acotamiento de ESTE slice a los dos extremos — el negocio confirmó que puede existir reparto compartido, pero no hay todavía un caso real que lo requiera (docs/02_DATABASE_DESIGN.md §7). Remover este CHECK, sin migración de datos, habilita valores intermedios más adelante.
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_porcentaje_extremos_check" CHECK (
  porcentaje_responsable_propietario IN (0, 100)
);

-- Gasto: una corrección nunca puede apuntar a sí misma.
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_no_autocorreccion_check" CHECK (
  ajusta_gasto_id IS NULL OR ajusta_gasto_id <> id
);

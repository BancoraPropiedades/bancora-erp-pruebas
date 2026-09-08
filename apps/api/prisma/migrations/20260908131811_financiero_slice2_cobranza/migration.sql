-- AlterTable
ALTER TABLE "movimientos_financieros" ADD COLUMN     "cobranza_id" UUID;

-- CreateTable
CREATE TABLE "cobranzas" (
    "id" UUID NOT NULL,
    "alquiler_id" UUID,
    "contrato_id" UUID,
    "importe" DECIMAL(14,2) NOT NULL,
    "moneda_id" UUID NOT NULL,
    "fecha_cobro" DATE NOT NULL,
    "periodo_devengado" DATE NOT NULL,
    "concepto_id" UUID NOT NULL,
    "metodo_pago_id" UUID NOT NULL,
    "ajusta_cobranza_id" UUID,
    "idempotency_key" TEXT,
    "responsable_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "cobranzas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cobranzas_idempotency_key_key" ON "cobranzas"("idempotency_key");

-- CreateIndex
CREATE INDEX "cobranzas_alquiler_id_periodo_devengado_idx" ON "cobranzas"("alquiler_id", "periodo_devengado");

-- CreateIndex
CREATE INDEX "cobranzas_contrato_id_idx" ON "cobranzas"("contrato_id");

-- CreateIndex
CREATE INDEX "cobranzas_fecha_cobro_idx" ON "cobranzas"("fecha_cobro");

-- CreateIndex
CREATE INDEX "movimientos_financieros_cobranza_id_idx" ON "movimientos_financieros"("cobranza_id");

-- AddForeignKey
ALTER TABLE "movimientos_financieros" ADD CONSTRAINT "movimientos_financieros_cobranza_id_fkey" FOREIGN KEY ("cobranza_id") REFERENCES "cobranzas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_alquiler_id_fkey" FOREIGN KEY ("alquiler_id") REFERENCES "alquileres"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_moneda_id_fkey" FOREIGN KEY ("moneda_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_concepto_id_fkey" FOREIGN KEY ("concepto_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_metodo_pago_id_fkey" FOREIGN KEY ("metodo_pago_id") REFERENCES "catalogo_valores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_ajusta_cobranza_id_fkey" FOREIGN KEY ("ajusta_cobranza_id") REFERENCES "cobranzas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =========================================================================
-- CHECK constraints no expresables en el DSL de Prisma
-- (docs/03_TECHNICAL_SPEC_FINANCIAL_SLICE_2.md; mismo flujo hand-edit ya
-- usado en la migración de Slice 1)
-- =========================================================================

-- Cobranza: alquiler_id XOR contrato_id (invariante 4 del Domain Model).
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_alquiler_xor_contrato_check" CHECK (
  (alquiler_id IS NOT NULL) <> (contrato_id IS NOT NULL)
);

-- Cobranza: importe siempre positivo.
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_importe_check" CHECK (importe > 0);

-- Cobranza: una corrección nunca puede apuntar a sí misma.
ALTER TABLE "cobranzas" ADD CONSTRAINT "cobranzas_no_autocorreccion_check" CHECK (
  ajusta_cobranza_id IS NULL OR ajusta_cobranza_id <> id
);
